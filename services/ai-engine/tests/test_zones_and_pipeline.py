import numpy as np
from app.config import settings
from app.inference.pipeline import CameraModelExecutionConfig, InferencePipeline
from app.models.base import BoundingBox, DetectionResult
from app.models.registry import ModelRegistry
from app.zones import Point, PolygonZone, filter_detections_by_zones, point_in_polygon


def test_point_in_polygon() -> None:
    square = [Point(x=0.2, y=0.2), Point(x=0.8, y=0.2), Point(x=0.8, y=0.8), Point(x=0.2, y=0.8)]
    assert point_in_polygon(0.5, 0.5, square) is True
    assert point_in_polygon(0.1, 0.1, square) is False


def test_zone_filtering_respects_exclusion_over_inclusion() -> None:
    det_inside = DetectionResult(label="person", confidence=0.9, bbox=BoundingBox(x1=450, y1=250, x2=550, y2=350))
    det_excluded = DetectionResult(label="person", confidence=0.9, bbox=BoundingBox(x1=50, y1=50, x2=150, y2=150))

    inclusion = [PolygonZone(name="Floor", points=[Point(x=0.0, y=0.0), Point(x=1.0, y=0.0), Point(x=1.0, y=1.0), Point(x=0.0, y=1.0)])]
    exclusion = [PolygonZone(name="Mask", points=[Point(x=0.0, y=0.0), Point(x=0.2, y=0.0), Point(x=0.2, y=0.2), Point(x=0.0, y=0.2)])]

    filtered = filter_detections_by_zones([det_inside, det_excluded], 1000, 1000, inclusion, exclusion)
    assert len(filtered) == 1
    assert filtered[0] == det_inside


def test_pipeline_does_not_fabricate_when_simulation_off() -> None:
    prev = settings.simulation_mode
    settings.simulation_mode = False
    try:
        pipeline = InferencePipeline(ModelRegistry())
        frame = np.zeros((720, 1280, 3), dtype=np.uint8)
        out = pipeline.run_frame(frame, [CameraModelExecutionConfig(model_id="fire-detector-v1", enabled=True)])
        assert len(out) == 1
        assert out[0].detections == []
    finally:
        settings.simulation_mode = prev


def test_pipeline_runs_labeled_simulation_when_enabled() -> None:
    prev = settings.simulation_mode
    settings.simulation_mode = True
    try:
        pipeline = InferencePipeline(ModelRegistry())
        frame = np.zeros((720, 1280, 3), dtype=np.uint8)
        out = pipeline.run_frame(frame, [CameraModelExecutionConfig(model_id="person-detector-v1", enabled=True)])
        assert len(out) == 1
        assert len(out[0].detections) == 1
        assert out[0].detections[0].metadata.get("simulation") is True
    finally:
        settings.simulation_mode = prev
