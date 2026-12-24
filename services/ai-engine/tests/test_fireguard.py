import numpy as np
from app.fireguard.extinguisher_guard import (
    ExtinguisherLocationTracker,
    ExtinguisherStateMachine,
)
from app.fireguard.yellow_guard import ObstructionStateMachine, detect_yellow_line_ratio


def test_yellow_line_segmentation() -> None:
    frame = np.zeros((100, 100, 3), dtype=np.uint8)
    frame[40:50, 10:90] = [220, 200, 20]  # Yellow floor line
    ratio = detect_yellow_line_ratio(frame)
    assert ratio > 0.05


def test_obstruction_state_machine_survives_brief_occlusion() -> None:
    sm = ObstructionStateMachine(max_duration_sec=300.0, occlusion_grace_sec=20.0, min_overlap_pct=30.0)

    assert sm.update("z1", "trk-1", 45.0, 0.0) == "zone.obstruction_started"
    assert sm.update("z1", "trk-1", 45.0, 100.0) == "OCCUPIED_MONITORING"
    # Brief 10s occlusion should NOT reset timer
    assert sm.update("z1", "trk-1", 0.0, 110.0) == "OCCLUDED_GRACE"
    assert sm.update("z1", "trk-1", 50.0, 305.0) == "zone.obstruction_confirmed"
    # Cleared after grace period expires
    assert sm.update("z1", "trk-1", 0.0, 330.0) == "zone.obstruction_cleared"


def test_extinguisher_camera_health_gate_never_reports_false_missing() -> None:
    sm = ExtinguisherStateMachine(missing_threshold_sec=60.0)

    offline = sm.evaluate("FE-001", camera_online=False, camera_obstructed=False, extinguisher_detected=False, visibility_ratio=0.0, access_blocked=False, timestamp_sec=100.0)
    assert offline["status"] == "CAMERA_UNAVAILABLE"
    assert offline["event"] == "extinguisher.camera_unavailable"

    blocked_view = sm.evaluate("FE-001", camera_online=True, camera_obstructed=False, extinguisher_detected=True, visibility_ratio=0.15, access_blocked=True, timestamp_sec=110.0)
    assert blocked_view["status"] == "COMPLETELY_OBSCURED"
    assert blocked_view["event"] == "extinguisher.visibility_obstructed"

    sm.evaluate("FE-002", camera_online=True, camera_obstructed=False, extinguisher_detected=False, visibility_ratio=0.0, access_blocked=False, timestamp_sec=0.0)
    missing = sm.evaluate("FE-002", camera_online=True, camera_obstructed=False, extinguisher_detected=False, visibility_ratio=0.0, access_blocked=False, timestamp_sec=65.0)
    assert missing["status"] == "MISSING"
    assert missing["event"] == "extinguisher.missing"


def test_extinguisher_wrong_location_cross_camera() -> None:
    tracker = ExtinguisherLocationTracker()
    alerts = tracker.check_wrong_location(
        missing_stations=[{"station_code": "FE-001", "camera_id": "cam-1"}],
        unassigned_detections=[{"camera_id": "cam-2"}],
    )
    assert len(alerts) == 1
    assert alerts[0]["event"] == "extinguisher.wrong_location"
    assert alerts[0]["detected_camera_id"] == "cam-2"


def test_shadow_mode_suppresses_high_and_critical_sirens() -> None:
    from app.worker.stream_monitor import classify_severity

    assert classify_severity(0.92, shadow_mode=True) == "LOW"
    assert classify_severity(0.70, shadow_mode=True) == "LOW"
    assert classify_severity(0.40, shadow_mode=True) is None
