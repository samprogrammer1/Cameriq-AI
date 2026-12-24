from typing import Literal
import numpy as np
from app.config import settings
from app.models.base import (
    BaseVisionModel,
    BoundingBox,
    DetectionResult,
    HardwareRequirements,
    ModelCategory,
    ModelManifest,
)


class YoloAdapterModel(BaseVisionModel):
    """Modular adapter supporting Ultralytics YOLO / ONNX / TensorRT weights."""

    def __init__(self, manifest: ModelManifest, target_classes: set[str], weights_path: str | None = None):
        self.manifest = manifest
        self.target_classes = target_classes
        self.weights_path = weights_path
        self._runtime: str = "onnx"
        self._model = None

    def load(self, device: str = "cpu", runtime: Literal["pytorch", "onnx", "tensorrt"] = "onnx") -> None:
        self._runtime = runtime
        if self.weights_path:
            try:
                from ultralytics import YOLO  # type: ignore

                self._model = YOLO(self.weights_path)
            except ImportError:
                self._model = None

    def predict(self, frame: np.ndarray, confidence_threshold: float) -> list[DetectionResult]:
        if self._model is not None:
            results = self._model.predict(frame, conf=confidence_threshold, verbose=False)
            detections: list[DetectionResult] = []
            for res in results:
                names = res.names
                for box in res.boxes:
                    cls_name = str(names[int(box.cls[0])]).lower()
                    if self.target_classes and cls_name not in self.target_classes:
                        continue
                    conf = float(box.conf[0])
                    if conf < confidence_threshold:
                        continue
                    x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                    detections.append(
                        DetectionResult(
                            label=cls_name,
                            confidence=conf,
                            bbox=BoundingBox(x1=x1, y1=y1, x2=x2, y2=y2),
                        )
                    )
            return detections

        # Never fabricate detections in production mode when weights are not loaded
        if not settings.simulation_mode:
            return []

        # Explicitly labeled simulation mode for hardware-less testing only
        h, w = frame.shape[:2]
        label = next(iter(self.target_classes), "object")
        return [
            DetectionResult(
                label=label,
                confidence=max(confidence_threshold, self.manifest.default_confidence),
                bbox=BoundingBox(x1=w * 0.25, y1=h * 0.25, x2=w * 0.55, y2=h * 0.75),
                metadata={"simulation": True},
            )
        ]


class ModelRegistry:
    def __init__(self) -> None:
        self._models: dict[str, BaseVisionModel] = {}
        self._register_defaults()

    def _register_defaults(self) -> None:
        defaults = [
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="person-detector-v1",
                    name="Person Detection",
                    version="1.0.0",
                    category=ModelCategory.HUMAN,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"person"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="vehicle-detector-v1",
                    name="Vehicle Detection",
                    version="1.0.0",
                    category=ModelCategory.VEHICLE,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"car", "truck", "bus", "motorcycle"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="fire-detector-v1",
                    name="Fire Detection",
                    version="1.0.0",
                    category=ModelCategory.FIRE_SAFETY,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.45,
                ),
                target_classes={"fire"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="smoke-detector-v1",
                    name="Smoke Detection",
                    version="1.0.0",
                    category=ModelCategory.FIRE_SAFETY,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.45,
                ),
                target_classes={"smoke"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="anpr-plate-v1",
                    name="Number Plate Recognition",
                    version="1.0.0",
                    category=ModelCategory.VEHICLE,
                    hardware_requirements=HardwareRequirements(min_vram_mb=1024, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.6,
                ),
                target_classes={"license_plate"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="ppe-safety-v1",
                    name="Worker Safety PPE Detection",
                    version="1.0.0",
                    category=ModelCategory.PPE,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"helmet", "no_helmet", "safety_vest", "gloves", "safety_glasses"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="fall-detector-v1",
                    name="Fall Detection",
                    version="1.0.0",
                    category=ModelCategory.HUMAN,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.55,
                ),
                target_classes={"fall"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="intrusion-zone-v1",
                    name="Restricted Zone & Intrusion",
                    version="1.0.0",
                    category=ModelCategory.SECURITY,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"person", "intrusion"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="defect-inspector-v1",
                    name="Manufacturing Surface Defect Inspection",
                    version="1.0.0",
                    category=ModelCategory.MANUFACTURING,
                    hardware_requirements=HardwareRequirements(min_vram_mb=1024, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.65,
                ),
                target_classes={"scratch", "crack", "paint_defect", "missing_component"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="yellow-guard-v1",
                    name="YellowGuard AI (Yellow Line & Obstruction)",
                    version="1.0.0",
                    category=ModelCategory.SECURITY,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"box", "pallet", "trolley", "forklift", "car", "truck", "person"},
            ),
            YoloAdapterModel(
                manifest=ModelManifest(
                    model_id="extinguisher-guard-v1",
                    name="ExtinguisherGuard AI (Presence, Visibility & Access)",
                    version="1.0.0",
                    category=ModelCategory.FIRE_SAFETY,
                    hardware_requirements=HardwareRequirements(min_vram_mb=512, supports_cpu=True, supports_tensorrt=True),
                    default_confidence=0.5,
                ),
                target_classes={"fire_extinguisher"},
            ),
        ]
        for model in defaults:
            self._models[model.manifest.model_id] = model

    def list_manifests(self) -> list[ModelManifest]:
        return [m.manifest for m in self._models.values()]

    def get(self, model_id: str) -> BaseVisionModel | None:
        return self._models.get(model_id)
