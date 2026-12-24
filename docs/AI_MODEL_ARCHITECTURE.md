# AI Model Architecture — Cameriq AI

## 1. Modular Model Abstraction

All Computer Vision models in `services/ai-engine` implement a strict, versioned interface so models can be swapped, upgraded, or run on CPU/ONNX/TensorRT without changing pipeline code.

```python
class ModelManifest(BaseModel):
    model_id: str
    name: str
    version: str
    category: ModelCategory
    supported_inputs: list[Literal["rgb", "thermal", "grayscale"]]
    hardware_requirements: HardwareReq  # min_vram_mb, supports_cpu, supports_tensorrt
    default_confidence: float
    license: str

class BaseVisionModel(ABC):
    manifest: ModelManifest
    @abstractmethod
    def load(self, device: str, runtime: Literal["pytorch", "onnx", "tensorrt"]) -> None: ...
    @abstractmethod
    def predict(self, frame: np.ndarray, config: CameraModelConfig) -> list[Detection]: ...
```

---

## 2. Inference Pipeline & Zone Filtering

```mermaid
flowchart LR
    FRM["Sampled Frame (NumPy BGR)"] --> PRE["Pre-filter: Exclusion Masks"]
    PRE --> SCHED["Active Model Scheduler (Per-Camera Config)"]
    SCHED --> DET["YOLO / Defect / Thermal Model"]
    DET --> TRK["ByteTrack Multi-Object Tracker"]
    TRK --> OCR["PaddleOCR (for Plates / Labels)"]
    OCR --> ZONE["Polygon Inclusion & Line-Crossing Logic"]
    ZONE --> CONF["Confidence & Cooldown Deduplication"]
    CONF --> OUT["Structured Detection Event"]
```

---

## 3. Computer Vision Modules (A–F)

| Module | Capabilities | Key Models / Logic | Guardrails & Constraints |
| :--- | :--- | :--- | :--- |
| **A. Fire & Environmental** | Fire, Smoke, Spark, Flood/Water, Abnormal Visual Activity, Thermal integration | Custom YOLO Fire/Smoke, Optical Flow/Texture anomaly, Thermal radiometric adapter | **RGB cameras cannot measure temperature or gas concentration.** Thermal requires dedicated thermal hardware. |
| **B. Vehicle Intelligence** | Car/Truck/Bus/Moto detection, counting, ANPR + OCR, Entry/Exit, Dwell time, Parking occupancy | YOLO Vehicle + Plate Detector + ByteTrack + PaddleOCR + Virtual Line-Crossing | Deduplication via `tracker_id` + cooldown window; low-confidence OCR flagged as `unverified`. |
| **C. Human Detection** | Person detection/counting/tracking, Fall detection, Loitering, Crowd, Restricted area, Occupancy | YOLO Person/Pose + ByteTrack + Dwell-time state machine | No biometric facial recognition; no criminal intent inference from appearance. |
| **D. Worker Safety (PPE)** | Helmet, Safety Vest, Gloves, Safety Glasses, Restricted Machinery Zone, Unsafe Proximity | YOLO-PPE + IoU/Centroid proximity to machinery polygons | Requires site validation on customer camera angles before production SLA claims. |
| **E. Security** | Intrusion, Boundary crossing, After-hours, Unattended object, Object removal, Door monitoring | ByteTrack + Stationary object timer + Schedule-gated zone rules | Schedule-aware (e.g., active only outside shift hours). |
| **F. Handicraft & Manufacturing** | Production/Machine/Material/Warehouse monitoring; Surface Scratch, Crack, Paint, Missing Component | Calibrated Defect-YOLO / Segmentation models | Precision defect inspection requires dedicated cameras, controlled lighting, and fixed calibration—not wide-angle CCTV. |

---

## 4. AI Camera Doctor (Image Quality & Enhancement)

Evaluates each camera periodically (or on-demand) for:
- **Metrics:** Resolution, Brightness histogram, Laplacian Blur, Motion Blur, Noise floor, Over/Underexposure ratio, Low-light SNR, Obstruction/Tamper (sudden frame freeze/blockage), FPS stability.
- **Enhancement (Non-Destructive):** Optional Zero-DCE (low-light), Real-ESRGAN (upscaling), or Deblurring for operator preview.
- **Strict Rule:** Original footage is **always** preserved untouched. AI-enhanced images are stored separately and **never** treated as verified forensic evidence (e.g., never fabricate missing license plate characters).

---

## 5. Hardware Agnosticism & Simulation Mode

- **Runtimes:** PyTorch (CUDA/CPU), ONNX Runtime (CPU/DirectML/CUDA), NVIDIA TensorRT (FP16/INT8).
- **Resource-Aware Scheduling:** Dynamic batching per GPU/CPU worker; drops or lowers sampling FPS gracefully under load rather than crashing.
- **Testing & Simulation Mode:** Supports uploaded MP4/MKV files and clearly labeled `SIMULATION` mode when physical cameras or GPUs are absent—never injecting fake detections into live production streams.
