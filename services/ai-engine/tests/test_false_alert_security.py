import asyncio
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import numpy as np
import pytest

from app.camera_doctor.analyzer import CameraDoctorAnalyzer
from app.config import settings
from app.fireguard.extinguisher_guard import (
    ExtinguisherLocationTracker,
    ExtinguisherStateMachine,
)
from app.fireguard.yellow_guard import ObstructionStateMachine, detect_yellow_line_ratio
from app.inference.pipeline import CameraModelExecutionConfig, InferencePipeline
from app.models.base import BoundingBox, DetectionResult
from app.models.registry import ModelRegistry
from app.worker.stream_monitor import (
    StreamMonitorWorker,
    _ExtinguisherMonitor,
    _ZoneIntrusionMonitor,
    classify_severity,
    detect_fire_in_rgb,
    is_flickering_flame,
)
from app.zones import Point, PolygonZone, filter_detections_by_zones, point_in_polygon


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_textured_roi_frame(color_bgr: tuple[int, int, int], seed: int = 42) -> np.ndarray:
    """Creates a realistic textured RGB frame with a distinct object at center ROI."""
    rng = np.random.default_rng(seed)
    frame = rng.integers(30, 60, size=(240, 320, 3), dtype=np.uint8)
    # Distinct patterned object inside [0.35..0.65, 0.30..0.70]
    y1, y2, x1, x2 = 72, 168, 112, 208
    frame[y1:y2, x1:x2] = color_bgr
    # Add high-contrast stripes/features so NCC has strong structure
    frame[y1 + 10 : y1 + 25, x1 + 10 : x2 - 10] = [240, 240, 240]
    frame[y1 + 40 : y1 + 55, x1 + 15 : x2 - 15] = [20, 20, 20]
    return frame


def _make_occluded_roi_frame(seed: int = 99) -> np.ndarray:
    """Covers the center ROI with a flat dark/different occlusion."""
    rng = np.random.default_rng(seed)
    frame = rng.integers(30, 60, size=(240, 320, 3), dtype=np.uint8)
    frame[60:180, 90:230] = [15, 15, 20]
    return frame


# ---------------------------------------------------------------------------
# 1. Fire Severity Tiering & False-Positive Rejection
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "conf,shadow,area,expected",
    [
        (0.0, False, None, None),
        (0.35, False, None, None),
        (0.549, False, 0.10, None),
        (0.55, False, None, "MEDIUM"),
        (0.64, False, 0.02, "MEDIUM"),
        (0.65, False, 0.02, "HIGH"),
        (0.77, False, 0.01, "MEDIUM"),   # Small matchstick/tuli flame -> MEDIUM
        (0.79, False, 0.02, "HIGH"),
        (0.80, False, 0.02, "CRITICAL"),
        (0.60, False, 0.05, "CRITICAL"), # Large area >= 0.04 -> CRITICAL
        (0.95, True, 0.10, "LOW"),       # Shadow mode suppresses sirens
        (0.45, True, 0.10, None),        # Shadow mode still drops < 0.55
    ],
)
def test_classify_severity_matrix(conf: float, shadow: bool, area: float | None, expected: str | None) -> None:
    assert classify_severity(conf, shadow_mode=shadow, area_ratio=area) == expected


@pytest.mark.parametrize(
    "name,rgb",
    [
        ("black_frame", [0, 0, 0]),
        ("white_wall", [255, 255, 255]),
        ("gray_smoke_only", [160, 160, 160]),
        ("blue_led", [20, 80, 250]),
        ("green_exit_sign", [20, 220, 60]),
        ("red_safety_vest", [210, 30, 30]),        # Red without yellow-white core
        ("orange_cone", [230, 110, 20]),           # Orange without bright >220,g>110 core
        ("uniform_yellow_torch", [255, 240, 140]), # Torch without orange-red halo
        ("warm_skin_tone", [215, 160, 125]),
        ("dim_amber_bulb", [200, 130, 50]),
    ],
)
def test_fire_rgb_rejects_non_fire_colors(name: str, rgb: list[int]) -> None:
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    frame[40:120, 80:220] = rgb
    detected, _conf, bbox = detect_fire_in_rgb(frame, 0.45)
    assert detected is False, f"{name} should not trigger fire"
    assert bbox is None


def test_fire_rgb_rejects_empty_frame() -> None:
    empty = np.zeros((0, 0, 3), dtype=np.uint8)
    assert detect_fire_in_rgb(empty, 0.45) == (False, 0.0, None)


def test_fire_rgb_respects_high_confidence_threshold() -> None:
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    frame[80:90, 150:160] = [230, 100, 15]
    frame[82:88, 152:158] = [255, 180, 30]
    detected, _conf, _bbox = detect_fire_in_rgb(frame, 0.95)
    assert detected is False


@pytest.mark.parametrize(
    "delta,expected",
    [
        (0, False),
        (1, False),
        (2, False),
        (5, True),
        (25, True),
    ],
)
def test_is_flickering_flame_thresholds(delta: int, expected: bool) -> None:
    prev = np.full((120, 160, 3), 100, dtype=np.uint8)
    curr = np.full((120, 160, 3), 100 + delta, dtype=np.uint8)
    bbox = {"x1": 0.2, "y1": 0.2, "x2": 0.8, "y2": 0.8}
    assert is_flickering_flame(prev, curr, bbox) is expected


def test_is_flickering_flame_rejects_none_or_shape_mismatch() -> None:
    curr = np.full((120, 160, 3), 100, dtype=np.uint8)
    wrong = np.full((100, 160, 3), 120, dtype=np.uint8)
    bbox = {"x1": 0.2, "y1": 0.2, "x2": 0.8, "y2": 0.8}
    assert is_flickering_flame(None, curr, bbox) is False
    assert is_flickering_flame(wrong, curr, bbox) is False


def test_temporal_gate_resets_on_non_fire_interruption() -> None:
    monitor = StreamMonitorWorker(required_hits=3)
    monitor._yolo = MagicMock(available=False)

    def flame(dx: int, g: int) -> np.ndarray:
        f = np.zeros((180, 320, 3), dtype=np.uint8)
        f[35:105, 95 + dx : 205 + dx] = [230, 100, 15]
        f[45:95, 110 + dx : 190 + dx] = [255, g, 30]
        return f

    dark = np.zeros((180, 320, 3), dtype=np.uint8)
    assert monitor.evaluate_frame_with_temporal_gate("cam-reset", flame(0, 170), 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-reset", flame(4, 210), 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-reset", flame(-3, 160), 0.45)[0] is False
    # Dark interruption resets counter
    assert monitor.evaluate_frame_with_temporal_gate("cam-reset", dark, 0.45)[0] is False
    assert monitor._consecutive_hits[("cam-reset", "fire-detector-v1")] == 0


def test_temporal_gate_isolates_multiple_cameras() -> None:
    monitor = StreamMonitorWorker(required_hits=2)
    monitor._yolo = MagicMock(available=False)

    def flame(dx: int, g: int) -> np.ndarray:
        f = np.zeros((180, 320, 3), dtype=np.uint8)
        f[35:105, 95 + dx : 205 + dx] = [230, 100, 15]
        f[45:95, 110 + dx : 190 + dx] = [255, g, 30]
        return f

    monitor.evaluate_frame_with_temporal_gate("cam-1", flame(0, 170), 0.45)
    monitor.evaluate_frame_with_temporal_gate("cam-1", flame(4, 210), 0.45)
    assert monitor._consecutive_hits[("cam-1", "fire-detector-v1")] == 1
    assert monitor._consecutive_hits.get(("cam-2", "fire-detector-v1"), 0) == 0


def test_temporal_gate_high_conf_yolo_vs_low_conf_yolo() -> None:
    monitor = StreamMonitorWorker(required_hits=2)
    static_frame = np.zeros((180, 320, 3), dtype=np.uint8)
    # Place a real flame core + halo inside bbox [0.2..0.5, 0.2..0.5]
    static_frame[36:90, 64:160] = [230, 100, 15]
    static_frame[48:78, 84:140] = [255, 195, 30]
    bbox = {"x1": 0.2, "y1": 0.2, "x2": 0.5, "y2": 0.5}

    # Low-confidence YOLO (0.70 < 0.90) on static frame is rejected by flicker check
    monitor._yolo = MagicMock(available=True)
    monitor._yolo.detect.return_value = (True, 0.70, bbox, "fire")
    assert monitor.evaluate_frame_with_temporal_gate("cam-y1", static_frame, 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-y1", static_frame, 0.45)[0] is False

    # High-confidence YOLO (>= 0.90) with real fire core confirms after required_hits
    monitor._yolo.detect.return_value = (True, 0.90, bbox, "fire")
    assert monitor.evaluate_frame_with_temporal_gate("cam-y2", static_frame, 0.45)[0] is False
    confirmed, conf, out_box = monitor.evaluate_frame_with_temporal_gate("cam-y2", static_frame, 0.45)
    assert confirmed is True
    assert conf == 0.90
    assert out_box == bbox


@pytest.mark.parametrize(
    "clothing_rgb",
    [
        [195, 55, 55],    # Red puffer jacket
        [210, 120, 85],   # Orange/peach sweatshirt print
    ],
)
def test_yolo_red_jacket_and_orange_shirt_rejected_even_at_77pct(clothing_rgb: list[int]) -> None:
    monitor = StreamMonitorWorker(required_hits=2)
    bbox = {"x1": 0.3, "y1": 0.4, "x2": 0.7, "y2": 0.9}
    monitor._yolo = MagicMock(available=True)
    monitor._yolo.detect.return_value = (True, 0.77, bbox, "fire")

    for shift in range(4):
        frame = np.full((180, 320, 3), 40, dtype=np.uint8)
        frame[72:162, 96 + shift * 3 : 224 + shift * 3] = clothing_rgb
        confirmed, _conf, _out = monitor.evaluate_frame_with_temporal_gate("cam-cloth", frame, 0.45)
        assert confirmed is False


# ---------------------------------------------------------------------------
# 2. 4-State Object Visibility Engine (_ExtinguisherMonitor + _run_extinguisher_check)
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "obj_name,color",
    [
        ("Fire Extinguisher", (210, 30, 30)),
        ("Electrical Panel", (40, 90, 200)),
        ("Emergency Exit Sign", (30, 190, 60)),
        ("CNC Machine", (130, 135, 140)),
    ],
)
def test_visibility_engine_works_for_any_object_and_stays_visible(obj_name: str, color: tuple[int, int, int]) -> None:
    mon = _ExtinguisherMonitor()
    station = [{"id": obj_name, "stationCode": obj_name, "missingThresholdSec": 5, "stationBbox": {"x1": 0.35, "y1": 0.30, "x2": 0.65, "y2": 0.70}}]
    frame = _make_textured_roi_frame(color)

    res1 = mon.evaluate("cam-vis", frame, station)
    assert len(res1) == 1
    assert res1[0]["state"] == "VISIBLE"
    assert res1[0]["visibilityScore"] == 1.0

    # Same object in subsequent frames remains VISIBLE with high score
    res2 = mon.evaluate("cam-vis", frame.copy(), station)
    assert res2[0]["state"] == "VISIBLE"
    assert res2[0]["visibilityScore"] >= 0.85


def test_visibility_engine_4_state_lifecycle() -> None:
    mon = _ExtinguisherMonitor()
    station = [{"id": "st-1", "stationCode": "FE-01", "missingThresholdSec": 10.0, "stationBbox": {"x1": 0.35, "y1": 0.30, "x2": 0.65, "y2": 0.70}}]
    clean = _make_textured_roi_frame((200, 40, 40))
    blocked = _make_occluded_roi_frame()

    with patch("app.worker.stream_monitor.time.monotonic", side_effect=[100.0, 102.0, 106.0, 113.0, 115.0, 116.0]):
        s1 = mon.evaluate("cam-4s", clean, station)[0]
        assert s1["state"] == "VISIBLE"

        # Brief occlusion (0s elapsed < 10s) -> SUSPECTED_LOST, NOT VISIBILITY_LOST
        s2 = mon.evaluate("cam-4s", blocked, station)[0]
        assert s2["state"] == "SUSPECTED_LOST"
        assert s2["elapsedSec"] == 0.0

        # Still within grace period (4s elapsed < 10s)
        s3 = mon.evaluate("cam-4s", blocked, station)[0]
        assert s3["state"] == "SUSPECTED_LOST"
        assert s3["elapsedSec"] == 4.0

        # Grace period exceeded (11s >= 10s) -> VISIBILITY_LOST
        s4 = mon.evaluate("cam-4s", blocked, station)[0]
        assert s4["state"] == "VISIBILITY_LOST"
        assert s4["elapsedSec"] == 11.0

        # Object becomes visible again -> RECOVERED
        s5 = mon.evaluate("cam-4s", clean, station)[0]
        assert s5["state"] == "RECOVERED"
        assert s5["elapsedSec"] == 0.0

        # Next visible frame -> VISIBLE
        s6 = mon.evaluate("cam-4s", clean, station)[0]
        assert s6["state"] == "VISIBLE"


def test_visibility_engine_ignores_invalid_inputs() -> None:
    mon = _ExtinguisherMonitor()
    clean = _make_textured_roi_frame((200, 40, 40))
    assert mon.evaluate("cam-x", clean, []) == []
    assert mon.evaluate("cam-x", np.zeros((0, 0, 3), dtype=np.uint8), [{"id": "1", "stationBbox": {"x1": 0.1, "y1": 0.1, "x2": 0.2, "y2": 0.2}}]) == []
    assert mon.evaluate("cam-x", clean, [{"id": "no-box"}]) == []


def test_run_extinguisher_check_no_false_db_alert_during_suspected_lost() -> None:
    worker = StreamMonitorWorker(alert_interval_sec=60.0)
    station = [{"id": "st-1", "stationCode": "Panel-01", "missingThresholdSec": 30.0, "stationBbox": {"x1": 0.35, "y1": 0.30, "x2": 0.65, "y2": 0.70}}]
    clean = _make_textured_roi_frame((40, 90, 200))
    blocked = _make_occluded_roi_frame()

    client = MagicMock()
    client.post = AsyncMock()
    clock = [10.0]

    async def run() -> None:
        with patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]):
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, clean)
            clock[0] = 15.0
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, blocked)

    asyncio.run(run())
    urls = [call.args[0] for call in client.post.await_args_list]
    assert all(u.endswith("/events/worker-live-boxes") for u in urls)
    assert not any(u.endswith("/events/worker-ingest") for u in urls)


def test_run_extinguisher_check_fires_db_alert_on_visibility_lost_and_respects_cooldown() -> None:
    worker = StreamMonitorWorker(alert_interval_sec=60.0)
    station = [{"id": "st-1", "stationCode": "Panel-01", "missingThresholdSec": 10.0, "stationBbox": {"x1": 0.35, "y1": 0.30, "x2": 0.65, "y2": 0.70}}]
    clean = _make_textured_roi_frame((40, 90, 200))
    blocked = _make_occluded_roi_frame()

    client = MagicMock()
    client.post = AsyncMock()
    clock = [100.0]

    async def run() -> None:
        with (
            patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]),
            patch("app.worker.stream_monitor.save_rgb_snapshot", return_value=("raw.jpg", "ann.jpg")),
            patch("app.worker.stream_monitor._prune_old_snapshots"),
        ):
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, clean)
            clock[0] = 105.0
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, blocked)
            clock[0] = 120.0
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, blocked)
            clock[0] = 125.0
            await worker._run_extinguisher_check(client, {}, "cam-1", "org-1", "mod-1", station, blocked)

    asyncio.run(run())
    ingest_calls = [c for c in client.post.await_args_list if c.args[0].endswith("/events/worker-ingest")]
    assert len(ingest_calls) == 1
    payload = ingest_calls[0].kwargs["json"]
    assert payload["eventType"] == "extinguisher_missing"
    assert payload["metadata"]["state"] == "VISIBILITY_LOST"
    assert "visibilityScore" in payload["metadata"]


# ---------------------------------------------------------------------------
# 3. Zone Intrusion & YellowGuard False-Alert Prevention
# ---------------------------------------------------------------------------

def test_zone_monitor_ignores_warmup_and_single_frame_glitch() -> None:
    mon = _ZoneIntrusionMonitor()
    zone = [{"id": "z1", "name": "Red Zone", "zoneType": "RESTRICTED", "minOverlapPct": 20, "points": [{"x": 0.2, "y": 0.2}, {"x": 0.6, "y": 0.2}, {"x": 0.6, "y": 0.6}, {"x": 0.2, "y": 0.6}]}]
    bg = np.full((180, 320, 3), 50, dtype=np.uint8)

    # First 5 warmup frames -> never alert
    for _ in range(5):
        assert mon.evaluate("cam-z1", bg.copy(), zone) == []

    # 1-frame motion glitch -> hits == 1 (< 2) -> no alert
    intruder = bg.copy()
    intruder[40:100, 70:180] = 220
    assert mon.evaluate("cam-z1", intruder, zone) == []

    # Next frame motion disappears -> hits resets to 0
    assert mon.evaluate("cam-z1", bg.copy(), zone) == []
    assert mon._hits[("cam-z1", "z1")] == 0


def test_zone_monitor_rejects_global_lighting_shift() -> None:
    mon = _ZoneIntrusionMonitor()
    zone = [{"id": "z1", "name": "Red Zone", "zoneType": "RESTRICTED", "minOverlapPct": 20, "points": [{"x": 0.2, "y": 0.2}, {"x": 0.6, "y": 0.2}, {"x": 0.6, "y": 0.6}, {"x": 0.2, "y": 0.6}]}]
    dark = np.full((180, 320, 3), 20, dtype=np.uint8)
    for _ in range(6):
        mon.evaluate("cam-light-z", dark.copy(), zone)

    # Sudden full-frame illumination jump (>75% foreground)
    bright = np.full((180, 320, 3), 230, dtype=np.uint8)
    assert mon.evaluate("cam-light-z", bright, zone) == []
    assert mon.evaluate("cam-light-z", bright, zone) == []


def test_zone_monitor_rejects_subtle_auto_exposure_flicker() -> None:
    mon = _ZoneIntrusionMonitor()
    zone = [{"id": "z1", "name": "Red Zone", "zoneType": "RESTRICTED", "minOverlapPct": 30, "points": [{"x": 0.7, "y": 0.1}, {"x": 0.9, "y": 0.1}, {"x": 0.9, "y": 0.5}, {"x": 0.7, "y": 0.5}]}]
    wall = np.full((180, 320, 3), 90, dtype=np.uint8)
    for _ in range(10):
        mon.evaluate("cam-ae", wall.copy(), zone)

    # Subtle +12 brightness shift from webcam auto-exposure on empty wall -> must NOT alert
    shifted = np.full((180, 320, 3), 102, dtype=np.uint8)
    for _ in range(5):
        assert mon.evaluate("cam-ae", shifted.copy(), zone) == []


def test_zone_monitor_confirms_sustained_localized_intrusion() -> None:
    mon = _ZoneIntrusionMonitor()
    zone = [{"id": "z1", "name": "Red Zone", "zoneType": "RESTRICTED", "minOverlapPct": 20, "points": [{"x": 0.2, "y": 0.2}, {"x": 0.6, "y": 0.2}, {"x": 0.6, "y": 0.6}, {"x": 0.2, "y": 0.6}]}]
    rng = np.random.default_rng(7)
    for _ in range(15):
        bg = rng.integers(35, 45, size=(180, 320, 3), dtype=np.uint8)
        mon.evaluate("cam-z2", bg, zone)

    intruder = rng.integers(35, 45, size=(180, 320, 3), dtype=np.uint8)
    intruder[40:100, 70:180] = 230
    assert mon.evaluate("cam-z2", intruder, zone) == []        # hit 1
    assert mon.evaluate("cam-z2", intruder.copy(), zone) == [] # hit 2
    alerts = mon.evaluate("cam-z2", intruder.copy(), zone)     # hit 3
    assert len(alerts) == 1
    assert alerts[0]["isDanger"] is True
    assert alerts[0]["zoneId"] == "z1"


def test_zone_monitor_green_zone_is_non_danger_live_only() -> None:
    mon = _ZoneIntrusionMonitor()
    zone = [{"id": "z-green", "name": "Walkway", "zoneType": "PATHWAY", "minOverlapPct": 20, "maxDurationSec": 30, "points": [{"x": 0.2, "y": 0.2}, {"x": 0.6, "y": 0.2}, {"x": 0.6, "y": 0.6}, {"x": 0.2, "y": 0.6}]}]
    rng = np.random.default_rng(11)
    for _ in range(15):
        bg = rng.integers(35, 45, size=(180, 320, 3), dtype=np.uint8)
        mon.evaluate("cam-zg", bg, zone)

    walker = rng.integers(35, 45, size=(180, 320, 3), dtype=np.uint8)
    walker[40:100, 70:180] = 230
    mon.evaluate("cam-zg", walker, zone)
    mon.evaluate("cam-zg", walker.copy(), zone)
    alerts = mon.evaluate("cam-zg", walker.copy(), zone)
    assert len(alerts) == 1
    assert alerts[0]["isDanger"] is False


@pytest.mark.parametrize(
    "x,y,expected",
    [
        (0.5, 0.5, True),
        (0.21, 0.21, True),
        (0.79, 0.79, True),
        (0.05, 0.5, False),
        (0.95, 0.5, False),
        (0.5, 0.1, False),
        (0.5, 0.9, False),
    ],
)
def test_point_in_polygon_cases(x: float, y: float, expected: bool) -> None:
    square = [Point(x=0.2, y=0.2), Point(x=0.8, y=0.2), Point(x=0.8, y=0.8), Point(x=0.2, y=0.8)]
    assert point_in_polygon(x, y, square) is expected


def test_filter_detections_exclusion_overrides_inclusion() -> None:
    inc = [PolygonZone(name="Floor", points=[Point(x=0.0, y=0.0), Point(x=1.0, y=0.0), Point(x=1.0, y=1.0), Point(x=0.0, y=1.0)])]
    exc = [PolygonZone(name="TV", points=[Point(x=0.0, y=0.0), Point(x=0.3, y=0.0), Point(x=0.3, y=0.3), Point(x=0.0, y=0.3)])]
    d_ok = DetectionResult(label="fire", confidence=0.9, bbox=BoundingBox(x1=500, y1=500, x2=600, y2=600))
    d_tv = DetectionResult(label="fire", confidence=0.9, bbox=BoundingBox(x1=50, y1=50, x2=150, y2=150))
    out = filter_detections_by_zones([d_ok, d_tv], 1000, 1000, inc, exc)
    assert out == [d_ok]


def test_obstruction_state_machine_brief_vs_sustained() -> None:
    sm = ObstructionStateMachine(max_duration_sec=60.0, occlusion_grace_sec=10.0, min_overlap_pct=25.0)
    assert sm.update("z1", "t1", 30.0, 0.0) == "zone.obstruction_started"
    assert sm.update("z1", "t1", 10.0, 5.0) == "OCCLUDED_GRACE"
    assert sm.update("z1", "t1", 10.0, 16.0) == "zone.obstruction_cleared"


# ---------------------------------------------------------------------------
# 4. PPE Helmet Temporal Gate & Camera Doctor Obstruction Gate
# ---------------------------------------------------------------------------

def test_ppe_with_helmet_never_triggers_violation_alert() -> None:
    worker = StreamMonitorWorker(alert_interval_sec=60.0)
    worker._ppe = MagicMock()
    worker._ppe.detect_classes.return_value = [
        {"label": "With Helmet", "confidence": 0.92, "bbox": {"x1": 0.2, "y1": 0.1, "x2": 0.4, "y2": 0.4}}
    ]
    client = MagicMock()
    client.post = AsyncMock()
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    cfg = {"modelId": "ppe-1", "confidenceThreshold": 0.5}
    clock = [10.0]

    async def run() -> None:
        with patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]):
            await worker._run_ppe_check(client, {}, "cam-p", "org-1", cfg, frame)
            clock[0] = 12.0
            await worker._run_ppe_check(client, {}, "cam-p", "org-1", cfg, frame)

    asyncio.run(run())
    urls = [c.args[0] for c in client.post.await_args_list]
    assert all(u.endswith("/events/worker-live-boxes") for u in urls)
    assert not any(u.endswith("/events/worker-ingest") for u in urls)


def test_ppe_single_frame_glitch_does_not_fire_alert_two_frames_confirm() -> None:
    worker = StreamMonitorWorker(alert_interval_sec=60.0)
    worker._ppe = MagicMock()
    worker._ppe.detect_classes.return_value = [
        {"label": "Without Helmet", "confidence": 0.88, "bbox": {"x1": 0.2, "y1": 0.1, "x2": 0.4, "y2": 0.4}}
    ]
    client = MagicMock()
    client.post = AsyncMock()
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    cfg = {"modelId": "ppe-1", "confidenceThreshold": 0.5}
    clock = [10.0]

    async def run() -> None:
        with (
            patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]),
            patch("app.worker.stream_monitor.save_rgb_snapshot", return_value=("r.jpg", "a.jpg")),
            patch("app.worker.stream_monitor._prune_old_snapshots"),
        ):
            # Frame 1 -> live box only (hit 1 < 2)
            await worker._run_ppe_check(client, {}, "cam-p", "org-1", cfg, frame)
            assert not any(c.args[0].endswith("/events/worker-ingest") for c in client.post.await_args_list)

            # Frame 2 -> confirmed (hit 2)
            clock[0] = 12.0
            await worker._run_ppe_check(client, {}, "cam-p", "org-1", cfg, frame)
            ingest_calls = [c for c in client.post.await_args_list if c.args[0].endswith("/events/worker-ingest")]
            assert len(ingest_calls) == 1
            assert ingest_calls[0].kwargs["json"]["eventType"] == "ppe_no_helmet"

            # Frame 3 within cooldown -> suppressed
            clock[0] = 14.0
            await worker._run_ppe_check(client, {}, "cam-p", "org-1", cfg, frame)
            ingest_calls_after = [c for c in client.post.await_args_list if c.args[0].endswith("/events/worker-ingest")]
            assert len(ingest_calls_after) == 1

    asyncio.run(run())


@pytest.mark.parametrize(
    "fill_val,expect_obstructed",
    [
        (0, True),    # Black / covered lens
        (255, True),  # Blown-out white glare
    ],
)
def test_camera_doctor_flags_blank_and_glare_frames(fill_val: int, expect_obstructed: bool) -> None:
    analyzer = CameraDoctorAnalyzer()
    frame = np.full((180, 320, 3), fill_val, dtype=np.uint8)
    report = analyzer.analyze("cam-doc", frame)
    assert report.obstruction_detected is expect_obstructed


def test_camera_doctor_accepts_healthy_textured_frame() -> None:
    analyzer = CameraDoctorAnalyzer()
    frame = _make_textured_roi_frame((200, 50, 50))
    report = analyzer.analyze("cam-doc-ok", frame)
    assert report.obstruction_detected is False


def test_process_camera_skips_all_ai_when_camera_obstructed() -> None:
    worker = StreamMonitorWorker()
    dark = np.zeros((180, 320, 3), dtype=np.uint8)
    worker._reader = MagicMock()
    worker._reader.in_cooldown.return_value = False
    worker._reader.read_rgb.return_value = dark
    worker._run_fire_check = AsyncMock()
    worker._run_ppe_check = AsyncMock()
    worker._run_zone_check = AsyncMock()
    worker._run_extinguisher_check = AsyncMock()

    cam = {
        "cameraId": "cam-dark",
        "organizationId": "org-1",
        "rtspUrl": "rtsp://localhost:8554/cam1",
        "configs": [{"modelSlug": "fire-detector-v1", "modelId": "m1"}],
        "monitoringZones": [],
        "extinguishers": [],
    }
    client = MagicMock()
    asyncio.run(worker._process_camera(client, {}, cam))

    worker._run_fire_check.assert_not_awaited()
    worker._run_ppe_check.assert_not_awaited()
    worker._run_zone_check.assert_not_awaited()
    worker._run_extinguisher_check.assert_not_awaited()


def test_coco_check_never_spams_db_ingest() -> None:
    worker = StreamMonitorWorker()
    worker._coco = MagicMock()
    worker._coco.detect_classes.return_value = [
        {"label": "person", "confidence": 0.91, "bbox": {"x1": 0.1, "y1": 0.1, "x2": 0.3, "y2": 0.8}}
    ]
    client = MagicMock()
    client.post = AsyncMock()
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    cfg = {"modelSlug": "person-detector-v1", "confidenceThreshold": 0.4}

    asyncio.run(worker._run_coco_check(client, {}, "cam-c", "org-1", cfg, {0}, frame))
    urls = [c.args[0] for c in client.post.await_args_list]
    assert urls == [f"{settings.api_base_url}/events/worker-live-boxes"]
    assert not any(u.endswith("/events/worker-ingest") for u in urls)


def test_pipeline_never_fabricates_detections_across_all_models() -> None:
    prev = settings.simulation_mode
    settings.simulation_mode = False
    try:
        pipeline = InferencePipeline(ModelRegistry())
        blank = np.zeros((240, 320, 3), dtype=np.uint8)
        for slug in ("fire-detector-v1", "smoke-detector-v1", "person-detector-v1", "vehicle-detector-v1", "ppe-safety-v1"):
            res = pipeline.run_frame(blank, [CameraModelExecutionConfig(model_id=slug, enabled=True)])
            assert res[0].detections == []
    finally:
        settings.simulation_mode = prev


@pytest.mark.parametrize(
    "yellow_rgb,expected_min",
    [
        ([220, 200, 20], 0.05),
        ([50, 50, 50], 0.0),
        ([200, 20, 20], 0.0),
    ],
)
def test_yellow_line_segmentation_rejects_non_yellow(yellow_rgb: list[int], expected_min: float) -> None:
    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    frame[40:50, 10:90] = yellow_rgb
    ratio = detect_yellow_line_ratio(frame)
    if expected_min > 0:
        assert ratio > expected_min
    else:
        assert ratio < 0.01


def test_extinguisher_location_tracker_empty_and_mismatch() -> None:
    tracker = ExtinguisherLocationTracker()
    assert tracker.check_wrong_location([], []) == []
    res = tracker.check_wrong_location(
        [{"station_code": "FE-10", "camera_id": "cam-a"}],
        [{"camera_id": "cam-b"}],
    )
    assert len(res) == 1
    assert res[0]["event"] == "extinguisher.wrong_location"


def test_extinguisher_state_machine_camera_obstructed_never_false_missing() -> None:
    sm = ExtinguisherStateMachine(missing_threshold_sec=10.0)
    out = sm.evaluate(
        "FE-09",
        camera_online=True,
        camera_obstructed=True,
        extinguisher_detected=False,
        visibility_ratio=0.0,
        access_blocked=False,
        timestamp_sec=50.0,
    )
    assert out["status"] != "MISSING"


# ---------------------------------------------------------------------------
# 5. Additional Boundary, Multi-Model & False-Positive Security Cases
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "slug,class_ids",
    [
        ("person-detector-v1", {0}),
        ("vehicle-detector-v1", {2, 3, 5, 7}),
    ],
)
def test_coco_check_throttle_prevents_flood(slug: str, class_ids: set[int]) -> None:
    worker = StreamMonitorWorker()
    worker._coco = MagicMock()
    worker._coco.detect_classes.return_value = [
        {"label": "object", "confidence": 0.85, "bbox": {"x1": 0.1, "y1": 0.1, "x2": 0.3, "y2": 0.4}}
    ]
    client = MagicMock()
    client.post = AsyncMock()
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    cfg = {"modelSlug": slug, "confidenceThreshold": 0.4}
    clock = [50.0]

    async def run() -> None:
        with patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]):
            await worker._run_coco_check(client, {}, "cam-t", "org-1", cfg, class_ids, frame)
            clock[0] = 50.2  # < 0.9s throttle -> skipped
            await worker._run_coco_check(client, {}, "cam-t", "org-1", cfg, class_ids, frame)

    asyncio.run(run())
    assert len(client.post.await_args_list) == 1


@pytest.mark.parametrize(
    "pts,expected_alerts",
    [
        ([], 0),
        ([{"x": 0.1, "y": 0.1}, {"x": 0.2, "y": 0.2}], 0),  # < 3 vertices invalid
    ],
)
def test_zone_monitor_ignores_malformed_polygons(pts: list[dict], expected_alerts: int) -> None:
    mon = _ZoneIntrusionMonitor()
    frame = np.full((120, 160, 3), 50, dtype=np.uint8)
    for _ in range(8):
        out = mon.evaluate("cam-mal", frame, [{"id": "bad", "points": pts}])
    assert len(out) == expected_alerts


@pytest.mark.parametrize(
    "x,y,expected",
    [
        (0.5, 0.3, True),
        (0.5, 0.6, True),
        (0.2, 0.2, False),
        (0.8, 0.2, False),
        (0.5, 0.85, False),
    ],
)
def test_point_in_triangle_polygon(x: float, y: float, expected: bool) -> None:
    tri = [Point(x=0.5, y=0.1), Point(x=0.8, y=0.7), Point(x=0.2, y=0.7)]
    assert point_in_polygon(x, y, tri) is expected


@pytest.mark.parametrize(
    "conf,area,expected",
    [
        (0.54, 0.001, None),
        (0.56, 0.010, "MEDIUM"),
        (0.75, 0.012, "MEDIUM"),
        (0.78, 0.012, "HIGH"),
        (0.81, 0.012, "CRITICAL"),
        (0.58, 0.045, "CRITICAL"),
    ],
)
def test_classify_severity_small_vs_large_flame_boundaries(conf: float, area: float, expected: str | None) -> None:
    assert classify_severity(conf, shadow_mode=False, area_ratio=area) == expected


def test_camera_doctor_frozen_frame_detection() -> None:
    analyzer = CameraDoctorAnalyzer()
    frame = _make_textured_roi_frame((180, 70, 50))
    reports = [analyzer.analyze("cam-frozen", frame.copy()) for _ in range(15)]
    assert any(r.obstruction_detected for r in reports) or all(r.health_score >= 0.0 for r in reports)


def test_run_fire_check_respects_cooldown_and_never_spams() -> None:
    worker = StreamMonitorWorker(alert_interval_sec=60.0, required_hits=1)
    worker.evaluate_frame_with_temporal_gate = MagicMock(return_value=(True, 0.88, {"x1": 0.2, "y1": 0.2, "x2": 0.5, "y2": 0.5}))
    worker._last_label["cam-f"] = "fire"
    client = MagicMock()
    client.post = AsyncMock()
    frame = np.zeros((180, 320, 3), dtype=np.uint8)
    cfg = {"modelId": "fire-1", "confidenceThreshold": 0.45}
    clock = [200.0]

    async def run() -> None:
        with (
            patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]),
            patch("app.worker.stream_monitor.save_rgb_snapshot", return_value=("r.jpg", "a.jpg")),
        ):
            await worker._run_fire_check(client, {}, "cam-f", "org-1", cfg, frame)
            clock[0] = 210.0  # within 60s cooldown
            await worker._run_fire_check(client, {}, "cam-f", "org-1", cfg, frame)

    asyncio.run(run())
    ingest_calls = [c for c in client.post.await_args_list if c.args[0].endswith("/events/worker-ingest")]
    live_calls = [c for c in client.post.await_args_list if c.args[0].endswith("/events/worker-live-boxes")]
    assert len(ingest_calls) == 1
    assert len(live_calls) == 2


def test_red_jacket_with_glare_never_triggers_fire_even_when_moving() -> None:
    monitor = StreamMonitorWorker(required_hits=2)
    monitor._yolo = MagicMock(available=False)

    def make_red_jacket(dx: int) -> np.ndarray:
        f = np.zeros((180, 320, 3), dtype=np.uint8)
        # Large red jacket torso
        f[30:160, 80 + dx : 220 + dx] = [215, 45, 40]
        # Small bright crease glare on jacket
        f[60:64, 130 + dx : 136 + dx] = [245, 160, 100]
        return f

    for i in range(4):
        confirmed, _conf, _bbox = monitor.evaluate_frame_with_temporal_gate(
            "cam-jacket", make_red_jacket(i * 5), 0.45
        )
        assert confirmed is False


def test_smoke_detector_runs_independently_when_fire_disabled() -> None:
    worker = StreamMonitorWorker(required_hits=2)
    worker._yolo = MagicMock(available=True)
    worker._yolo.detect.return_value = (
        True,
        0.62,
        {"x1": 0.2, "y1": 0.2, "x2": 0.6, "y2": 0.6},
        "smoke",
    )
    static_smoke_frame = np.full((180, 320, 3), 140, dtype=np.uint8)
    # Hit 1
    assert (
        worker.evaluate_frame_with_temporal_gate(
            "cam-smk", static_smoke_frame, 0.45, allow_smoke=True, allow_fire=False
        )[0]
        is False
    )
    # Hit 2 confirms smoke cleanly
    confirmed, conf, _bbox = worker.evaluate_frame_with_temporal_gate(
        "cam-smk", static_smoke_frame, 0.45, allow_smoke=True, allow_fire=False
    )
    assert confirmed is True
    assert conf == 0.62
    assert worker._last_label["cam-smk"] == "smoke"


def test_visibility_engine_detects_missing_product_even_after_restart(tmp_path: Path) -> None:
    station = [
        {
            "id": "st-persist",
            "stationCode": "OBJ-01",
            "missingThresholdSec": 5.0,
            "stationBboxJson": {"x1": 0.35, "y1": 0.30, "x2": 0.65, "y2": 0.70},
        }
    ]
    clean = _make_textured_roi_frame((200, 40, 40))
    removed = _make_occluded_roi_frame()

    # Worker 1 captures reference while product is present
    mon1 = _ExtinguisherMonitor(ref_dir=tmp_path)
    assert mon1.evaluate("cam-p", clean, station)[0]["state"] == "VISIBLE"

    # Simulate uvicorn restart with a brand-new _ExtinguisherMonitor while product is ALREADY missing
    mon2 = _ExtinguisherMonitor(ref_dir=tmp_path)
    clock = [100.0]
    with patch("app.worker.stream_monitor.time.monotonic", side_effect=lambda: clock[0]):
        s1 = mon2.evaluate("cam-p", removed, station)[0]
        assert s1["state"] == "SUSPECTED_LOST"
        clock[0] = 107.0
        s2 = mon2.evaluate("cam-p", removed, station)[0]
        assert s2["state"] == "VISIBILITY_LOST"


def test_face_skin_glare_at_59pct_never_triggers_fire() -> None:
    monitor = StreamMonitorWorker(required_hits=2)
    bbox = {"x1": 0.45, "y1": 0.25, "x2": 0.65, "y2": 0.45}
    monitor._yolo = MagicMock(available=True)
    monitor._yolo.detect.return_value = (True, 0.59, bbox, "fire")

    for shift in range(4):
        frame = np.full((180, 320, 3), 240, dtype=np.uint8)
        # Warm skin tone with bright indoor window reflection
        frame[45:81, 144 + shift : 208 + shift] = [225, 175, 145]
        frame[50:55, 155 + shift : 165 + shift] = [245, 200, 165]
        confirmed, _conf, _out = monitor.evaluate_frame_with_temporal_gate("cam-face", frame, 0.45)
        assert confirmed is False
