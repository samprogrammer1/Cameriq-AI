import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from app.camera_doctor.analyzer import CameraDoctorAnalyzer, CameraHealthReport
from app.config import settings
from app.fireguard.yellow_guard import detect_yellow_line_ratio
from app.inference.pipeline import CameraModelExecutionConfig, InferencePipeline, ModelInferenceOutput
from app.llm.assistant import AssistantQueryRequest, AssistantQueryResponse, AssistantWorkflow
from app.models.base import ModelManifest
from app.models.registry import ModelRegistry
from app.worker.stream_monitor import StreamMonitorWorker

_box_ws_clients: dict[str, set[WebSocket]] = {}


async def _broadcast_live_boxes(camera_id: str, detections: list[dict]) -> None:
    targets = list(_box_ws_clients.get(camera_id, ())) + list(_box_ws_clients.get("all", ()))
    if not targets:
        return
    payload = {"cameraId": camera_id, "detections": detections}
    dead: list[WebSocket] = []
    for ws in targets:
        try:
            await ws.send_json(payload)
        except Exception:
            dead.append(ws)
    for ws in dead:
        for bucket in _box_ws_clients.values():
            bucket.discard(ws)


stream_monitor = StreamMonitorWorker(
    alert_interval_sec=settings.alert_interval_sec,
    required_hits=2,
    on_live_boxes=_broadcast_live_boxes,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(stream_monitor.run_forever())
    try:
        yield
    finally:
        stream_monitor.stop()
        task.cancel()


app = FastAPI(
    title="Cameriq AI Vision & LLM Engine",
    version="0.1.0",
    description="Decoupled Computer Vision and LangGraph Compute Plane",
    lifespan=lifespan,
)


@app.websocket("/ws/boxes/{camera_id}")
async def live_boxes_ws(websocket: WebSocket, camera_id: str):
    await websocket.accept()
    _box_ws_clients.setdefault(camera_id, set()).add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        for bucket in _box_ws_clients.values():
            bucket.discard(websocket)

registry = ModelRegistry()
pipeline = InferencePipeline(registry)
camera_doctor = CameraDoctorAnalyzer()
assistant_workflow = AssistantWorkflow()


class FrameInferenceRequest(BaseModel):
    camera_id: str
    width: int = Field(default=1280, ge=64, le=7680)
    height: int = Field(default=720, ge=64, le=4320)
    configs: list[CameraModelExecutionConfig]


class FrameInferenceResponse(BaseModel):
    camera_id: str
    simulation_mode: bool
    results: list[ModelInferenceOutput]


class CameraDoctorRequest(BaseModel):
    camera_id: str
    width: int = Field(default=1280, ge=64, le=7680)
    height: int = Field(default=720, ge=64, le=4320)
    mean_brightness: int = Field(default=120, ge=0, le=255)


@app.get("/health/live")
def health_live() -> dict[str, str]:
    return {
        "status": "ok",
        "service": settings.service_name,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/health/ready")
def health_ready() -> dict[str, str | bool]:
    return {
        "status": "ready",
        "simulation_mode": settings.simulation_mode,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/v1/models", response_model=list[ModelManifest])
def list_models() -> list[ModelManifest]:
    return registry.list_manifests()


@app.post("/api/v1/infer/test-frame", response_model=FrameInferenceResponse)
def infer_test_frame(req: FrameInferenceRequest) -> FrameInferenceResponse:
    blank_frame = np.zeros((req.height, req.width, 3), dtype=np.uint8)
    results = pipeline.run_frame(blank_frame, req.configs)
    return FrameInferenceResponse(
        camera_id=req.camera_id,
        simulation_mode=settings.simulation_mode,
        results=results,
    )


@app.post("/api/v1/camera-doctor/analyze", response_model=CameraHealthReport)
def analyze_camera_health(req: CameraDoctorRequest) -> CameraHealthReport:
    sample = np.full((req.height, req.width, 3), req.mean_brightness, dtype=np.uint8)
    return camera_doctor.analyze(req.camera_id, sample)


@app.post("/api/v1/assistant/query", response_model=AssistantQueryResponse)
async def run_assistant(req: AssistantQueryRequest) -> AssistantQueryResponse:
    return await assistant_workflow.run(req)


@app.post("/api/v1/fireguard/yellow-line-assist")
def yellow_line_assist(req: CameraDoctorRequest) -> dict[str, object]:
    sample = np.full((req.height, req.width, 3), req.mean_brightness, dtype=np.uint8)
    ratio = detect_yellow_line_ratio(sample)
    return {
        "camera_id": req.camera_id,
        "yellow_pixel_ratio": ratio,
        "recommendation": "Refine polygon manually on live preview if floor markings are faded.",
    }
