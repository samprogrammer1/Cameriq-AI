# Video Processing Architecture — Cameriq AI

## 1. Ingestion & Processing Pipeline

```mermaid
flowchart TB
    subgraph Sources["Camera & NVR Sources"]
        RTSP["RTSP / IP Cameras"]
        ONVIF["ONVIF Discovery"]
        DVR["Analog DVR / NVR RTSP Output"]
        FILE["Uploaded Test Video"]
    end

    subgraph MediaMTX["MediaMTX Router"]
        INGEST["RTSP Server / Puller"]
        WEBRTC["WebRTC (Low-Latency Live)"]
        HLS["HLS (Compatible Playback)"]
    end

    subgraph Worker["Python Video Worker"]
        DEC["FFmpeg / OpenCV Decoder"]
        RING["In-Memory Ring Buffer (Pre-Event 10s)"]
        SAMP["Adaptive Frame Sampler (1-15 FPS)"]
        AI["AI Inference Engine"]
        CLIP["FFmpeg Clip Extractor"]
    end

    RTSP --> INGEST
    ONVIF --> INGEST
    DVR --> INGEST
    INGEST --> WEBRTC
    INGEST --> HLS
    INGEST --> DEC
    FILE --> DEC
    DEC --> RING
    DEC --> SAMP
    SAMP --> AI
    AI -->|Event Trigger| CLIP
    RING --> CLIP
```

---

## 2. Core Reliability & Performance Mechanisms

### 2.1 Stream Health & Reconnection
- **Watchdog Loop:** Monitors frame arrival timestamps per stream.
- **Exponential Backoff:** On disconnect, retries at `1s → 2s → 4s → 8s → 30s (cap)`.
- **Circuit Breaker:** Marks camera `OFFLINE` or `DEGRADED` in NestJS after threshold failures and emits a Camera Health alert.

### 2.2 Frame Sampling & Duplicate Prevention
- **Per-Camera Configurable FPS:** Operators set `processing_fps` (e.g., `2 FPS` for parking, `10 FPS` for fast conveyor belts) independently of the camera's native recording FPS (`25–30 FPS`).
- **Motion-Gated Pre-Filter (Optional):** Skips heavy YOLO inference on static scenes using lightweight frame-differencing while keeping periodic heartbeat frames.
- **Deduplication:** ByteTrack `tracker_id` + per-zone cooldown timers prevent emitting 30 identical events for a single parked car or person.

### 2.3 Evidence Clip Generation
- Each active stream maintains a lightweight **in-memory ring buffer** (e.g., last 10 seconds of encoded GOP packets or keyframes).
- When an event fires and recording is enabled, FFmpeg flushes the pre-event buffer + 10–15 seconds post-event into an MP4 clip stored in S3/MinIO, preserving original frames untouched.

### 2.4 Secure Streaming to Frontend
- Cameras are **never** exposed directly to the browser.
- Frontend requests a short-lived signed stream token from NestJS (`POST /cameras/:id/stream-token`).
- NestJS verifies 5-level camera permissions (`VIEW_LIVE`), issues a scoped JWT/HMAC token, and proxies/validates MediaMTX WebRTC/HLS playback.
