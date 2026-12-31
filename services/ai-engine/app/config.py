from pathlib import Path
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    service_name: str = "cameriq-ai-engine"
    environment: str = "development"
    simulation_mode: bool = False
    shadow_mode: bool = False
    redis_url: str = "redis://localhost:6379/0"
    api_base_url: str = Field(
        default="http://localhost:4000/api/v1",
        validation_alias=AliasChoices("AI_API_BASE_URL", "API_BASE_URL"),
    )
    organization_id: str = Field(
        default="",
        validation_alias=AliasChoices("AI_ORGANIZATION_ID", "ORGANIZATION_ID"),
    )
    fire_onnx_path: str = str(Path(__file__).resolve().parents[1] / "weights" / "fire_smoke_yolov8n.onnx")
    yolo_coco_path: str = str(Path(__file__).resolve().parents[1] / "weights" / "yolov8n.onnx")
    ppe_onnx_path: str = str(Path(__file__).resolve().parents[1] / "weights" / "ppe_helmet.onnx")
    alert_interval_sec: float = 15.0

    model_config = {
        "env_prefix": "AI_",
        "env_file": str(Path(__file__).resolve().parents[3] / ".env"),
        "extra": "ignore",
    }


settings = Settings()
