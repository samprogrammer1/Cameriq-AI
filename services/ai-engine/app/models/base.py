from abc import ABC, abstractmethod
from enum import Enum
from typing import Any, Literal
import numpy as np
from pydantic import BaseModel, Field


class ModelCategory(str, Enum):
    FIRE_SAFETY = "FIRE_SAFETY"
    VEHICLE = "VEHICLE"
    HUMAN = "HUMAN"
    PPE = "PPE"
    SECURITY = "SECURITY"
    MANUFACTURING = "MANUFACTURING"
    QUALITY = "QUALITY"


class HardwareRequirements(BaseModel):
    min_vram_mb: int = 0
    supports_cpu: bool = True
    supports_tensorrt: bool = False


class ModelManifest(BaseModel):
    model_id: str
    name: str
    version: str
    category: ModelCategory
    supported_inputs: list[Literal["rgb", "thermal", "grayscale"]] = Field(default_factory=lambda: ["rgb"])
    hardware_requirements: HardwareRequirements
    default_confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    license: str = "Apache-2.0"


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float


class DetectionResult(BaseModel):
    label: str
    confidence: float
    bbox: BoundingBox
    tracker_id: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class BaseVisionModel(ABC):
    manifest: ModelManifest

    @abstractmethod
    def load(self, device: str = "cpu", runtime: Literal["pytorch", "onnx", "tensorrt"] = "onnx") -> None:
        """Load model weights into the target runtime."""

    @abstractmethod
    def predict(self, frame: np.ndarray, confidence_threshold: float) -> list[DetectionResult]:
        """Run inference on a single BGR frame."""
