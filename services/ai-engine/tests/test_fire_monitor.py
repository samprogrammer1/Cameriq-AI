import numpy as np
from app.worker.stream_monitor import StreamMonitorWorker, classify_severity, detect_fire_in_rgb


def test_fire_detector_ignores_dark_or_normal_frames() -> None:
    dark = np.zeros((180, 320, 3), dtype=np.uint8)
    detected, conf, bbox = detect_fire_in_rgb(dark, 0.45)
    assert detected is False
    assert conf == 0.0
    assert bbox is None


def test_uniform_yellow_flashlight_without_orange_halo_is_rejected() -> None:
    flashlight = np.zeros((180, 320, 3), dtype=np.uint8)
    # Bright uniform yellow-white torch without orange-red outer flame halo
    flashlight[40:100, 100:200] = [255, 240, 140]
    detected, _conf, bbox = detect_fire_in_rgb(flashlight, 0.45)
    assert detected is False
    assert bbox is None


def test_confidence_tiering_policy() -> None:
    assert classify_severity(0.40) is None
    assert classify_severity(0.58) == "MEDIUM"
    assert classify_severity(0.68) == "HIGH"
    assert classify_severity(0.85) == "CRITICAL"


def test_switching_on_warm_night_light_does_not_false_trigger() -> None:
    monitor = StreamMonitorWorker(required_hits=3)
    dark = np.zeros((180, 320, 3), dtype=np.uint8)
    warm_bulb = np.zeros((180, 320, 3), dtype=np.uint8)
    warm_bulb[40:100, 100:200] = [250, 140, 20]

    # Frame 1: Dark, Frame 2: Light switched ON (1st transient), Frame 3-4: Steady light
    assert monitor.evaluate_frame_with_temporal_gate("cam-light", dark.copy(), 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-light", warm_bulb.copy(), 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-light", warm_bulb.copy(), 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-light", warm_bulb.copy(), 0.45)[0] is False


def test_flickering_fire_across_3_consecutive_frames_confirms() -> None:
    monitor = StreamMonitorWorker(required_hits=3)

    def make_fire_frame(dy: int, dx: int, core_g: int) -> np.ndarray:
        f = np.zeros((180, 320, 3), dtype=np.uint8)
        f[35 + dy : 105 + dy, 95 + dx : 205 + dx] = [230, 100, 15]   # orange-red outer halo
        f[45 + dy : 95 + dy, 110 + dx : 190 + dx] = [255, core_g, 30]  # bright flame core
        return f

    f1 = make_fire_frame(0, 0, 180)
    f2 = make_fire_frame(-3, 4, 210)
    f3 = make_fire_frame(2, -3, 165)
    f4 = make_fire_frame(-2, 5, 195)

    assert monitor.evaluate_frame_with_temporal_gate("cam-fire", f1, 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-fire", f2, 0.45)[0] is False
    assert monitor.evaluate_frame_with_temporal_gate("cam-fire", f3, 0.45)[0] is False
    confirmed, conf4, bbox4 = monitor.evaluate_frame_with_temporal_gate("cam-fire", f4, 0.45)

    assert confirmed is True
    assert conf4 >= 0.7
    assert bbox4 is not None
