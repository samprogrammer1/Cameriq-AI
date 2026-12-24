from app.vehicles.tracker_and_anpr import (
    GateLine,
    Point2D,
    VehicleTrackerDeduplicator,
    check_line_crossing,
)


def test_line_crossing_entry_and_exit() -> None:
    gate = GateLine(start=Point2D(0.0, 0.5), end=Point2D(1.0, 0.5))

    assert check_line_crossing(Point2D(0.5, 0.4), Point2D(0.5, 0.6), gate) == "ENTRY"
    assert check_line_crossing(Point2D(0.5, 0.6), Point2D(0.5, 0.4), gate) == "EXIT"
    assert check_line_crossing(Point2D(0.5, 0.2), Point2D(0.5, 0.3), gate) is None


def test_tracker_deduplicator_cooldown() -> None:
    dedup = VehicleTrackerDeduplicator(cooldown_sec=60.0)
    assert dedup.should_emit("trk-1", "ENTRY", 100.0) is True
    assert dedup.should_emit("trk-1", "ENTRY", 120.0) is False
    assert dedup.should_emit("trk-1", "ENTRY", 165.0) is True
