import numpy as np
from pydantic import BaseModel, Field


class CameraHealthReport(BaseModel):
    camera_id: str
    resolution: str
    brightness_mean: float
    sharpness_score: float
    overexposed_ratio: float
    underexposed_ratio: float
    obstruction_detected: bool
    health_score: int = Field(ge=0, le=100)
    night_visibility: str
    motion_blur_level: str
    recommendations: list[str]
    evidence_integrity_note: str = (
        "Original footage is preserved untouched. Enhancement never fabricates forensic details."
    )


class CameraDoctorAnalyzer:
    """Evaluates image quality metrics from a BGR frame using deterministic NumPy analysis."""

    def analyze(self, camera_id: str, frame: np.ndarray) -> CameraHealthReport:
        if frame.size == 0:
            return CameraHealthReport(
                camera_id=camera_id,
                resolution="0x0",
                brightness_mean=0.0,
                sharpness_score=0.0,
                overexposed_ratio=0.0,
                underexposed_ratio=1.0,
                obstruction_detected=True,
                health_score=0,
                night_visibility="Poor",
                motion_blur_level="High",
                recommendations=["Check camera video feed; empty frame received."],
            )

        h, w = frame.shape[:2]
        gray = frame.mean(axis=2) if frame.ndim == 3 else frame.astype(np.float32)

        brightness = float(gray.mean())
        overexposed = float((gray > 240).mean())
        underexposed = float((gray < 25).mean())
        std_dev = float(gray.std())

        # Discrete Laplacian variance approximation for sharpness/blur
        lap = (
            gray[:-2, 1:-1]
            + gray[2:, 1:-1]
            + gray[1:-1, :-2]
            + gray[1:-1, 2:]
            - 4.0 * gray[1:-1, 1:-1]
        )
        sharpness = float(lap.var()) if lap.size > 0 else 0.0
        obstruction = std_dev < 4.0

        recommendations: list[str] = []
        score = 100

        if obstruction:
            score -= 50
            recommendations.append("Possible camera obstruction or lens blockage; inspect housing.")
        if underexposed > 0.45 or brightness < 45:
            score -= 20
            recommendations.append("Low-light visibility detected; consider IR illumination or lighting.")
        if overexposed > 0.25:
            score -= 15
            recommendations.append("Overexposure detected; optimize exposure or adjust camera angle.")
        if sharpness < 50.0:
            score -= 15
            recommendations.append("High blur/low sharpness detected; clean lens or increase shutter speed.")

        if not recommendations:
            recommendations.append("Camera image quality is healthy for AI inference.")

        return CameraHealthReport(
            camera_id=camera_id,
            resolution=f"{w}x{h}",
            brightness_mean=round(brightness, 2),
            sharpness_score=round(sharpness, 2),
            overexposed_ratio=round(overexposed, 4),
            underexposed_ratio=round(underexposed, 4),
            obstruction_detected=obstruction,
            health_score=max(0, min(100, score)),
            night_visibility="Poor" if brightness < 45 else "Good",
            motion_blur_level="High" if sharpness < 50 else "Low",
            recommendations=recommendations,
        )
