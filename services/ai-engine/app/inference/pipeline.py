import numpy as np
from pydantic import BaseModel, Field
from app.models.base import DetectionResult
from app.models.registry import ModelRegistry
from app.zones import PolygonZone, filter_detections_by_zones


class CameraModelExecutionConfig(BaseModel):
    model_id: str
    enabled: bool = True
    confidence_threshold: float = Field(default=0.5, ge=0.05, le=1.0)
    detection_zones: list[PolygonZone] = Field(default_factory=list)
    exclusion_zones: list[PolygonZone] = Field(default_factory=list)


class ModelInferenceOutput(BaseModel):
    model_id: str
    detections: list[DetectionResult]


class InferencePipeline:
    def __init__(self, registry: ModelRegistry) -> None:
        self.registry = registry

    def run_frame(
        self,
        frame: np.ndarray,
        configs: list[CameraModelExecutionConfig],
    ) -> list[ModelInferenceOutput]:
        h, w = frame.shape[:2]
        outputs: list[ModelInferenceOutput] = []

        for cfg in configs:
            if not cfg.enabled:
                continue
            model = self.registry.get(cfg.model_id)
            if model is None:
                continue

            raw = model.predict(frame, cfg.confidence_threshold)
            zoned = filter_detections_by_zones(
                raw,
                frame_width=w,
                frame_height=h,
                detection_zones=cfg.detection_zones,
                exclusion_zones=cfg.exclusion_zones,
            )
            outputs.append(ModelInferenceOutput(model_id=cfg.model_id, detections=zoned))

        return outputs
