# System Architecture — Cameriq AI

## 1. Architectural Philosophy

Cameriq AI follows a **Modular Monolith + Dedicated Compute Plane** architecture:
- **Control Plane (NestJS):** Owns tenancy, RBAC/ABAC permissions, camera registry, event state, rules, billing, notifications, and public APIs.
- **Compute / Vision Plane (Python FastAPI):** Owns video decoding, frame sampling, PyTorch/ONNX/TensorRT inference, ByteTrack tracking, PaddleOCR, Camera Doctor, and LangGraph orchestration.
- **Media Plane (MediaMTX + FFmpeg):** Owns RTSP/ONVIF ingestion, stream restreaming, WebRTC/HLS delivery, and clip extraction.

This avoids unnecessary microservice sprawl while keeping GPU-heavy Python AI inference cleanly decoupled from Node.js I/O and business logic.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Edge["Cameras & Edge Sources"]
        CAM["IP / ONVIF Cameras"]
        NVR["DVR / NVR (Analog CCTV)"]
        VID["Uploaded Test Videos"]
    end

    subgraph Media["Media Plane"]
        MTX["MediaMTX (RTSP / WebRTC / HLS)"]
        FF["FFmpeg / GStreamer Workers"]
    end

    subgraph Compute["AI & LLM Compute Plane (Python 3.12 / FastAPI)"]
        ING["Stream Sampler & Decoder"]
        CV["CV Inference Engine (YOLO / ByteTrack / PaddleOCR)"]
        DOC["Camera Doctor (IQA & Enhancement)"]
        LG["LangGraph AI Assistant & Report Engine"]
    end

    subgraph Control["Control Plane (NestJS / TypeScript)"]
        API["REST API & Swagger"]
        AUTH["Auth, Tenant & 5-Level RBAC Guard"]
        EVT["Event & Rule Engine"]
        NOTIF["Notification Dispatcher"]
        WS["Socket.IO Gateway"]
        MCP["MCP Server"]
    end

    subgraph Data["Data & Storage Layer"]
        PG[("PostgreSQL + Prisma")]
        RED[("Redis + BullMQ")]
        QDR[("Qdrant Vector DB")]
        OBJ[("S3 / MinIO Object Storage")]
    end

    subgraph Client["Frontend & External Integrations"]
        WEB["Next.js 16 Enterprise Dashboard"]
        SDK["TS / Python SDKs & Webhooks"]
        EXT["Slack / ERP / WhatsApp / Email"]
    end

    CAM -->|RTSP/ONVIF| MTX
    NVR -->|RTSP| MTX
    VID -->|Upload| OBJ
    MTX -->|RTSP Pull| ING
    MTX -->|HLS/WebRTC via Auth Proxy| WEB
    ING --> CV
    ING --> DOC
    CV -->|Detection Payloads| RED
    DOC -->|Health Reports| RED
    RED -->|BullMQ Jobs| EVT
    EVT --> PG
    EVT --> QDR
    EVT --> WS
    EVT --> NOTIF
    FF -->|Snapshots & Clips| OBJ
    WS -->|Real-time Alerts| WEB
    WEB -->|REST / Graph/ Auth| API
    API --> AUTH
    AUTH --> PG
    API --> LG
    LG --> QDR
    LG --> API
    MCP --> AUTH
    NOTIF --> EXT
    SDK --> API
```

---

## 3. End-to-End Camera-to-AI-Event Flow

```mermaid
sequenceDiagram
    autonumber
    participant Cam as Camera / NVR
    participant MTX as MediaMTX
    participant AI as Python AI Worker
    participant Redis as Redis / BullMQ
    participant API as NestJS Event Engine
    participant DB as PostgreSQL
    participant S3 as MinIO / S3
    participant UI as Next.js Dashboard

    Cam->>MTX: Push/Pull RTSP Stream
    AI->>MTX: Subscribe to Camera Stream (per-camera FPS)
    AI->>AI: Sample Frame & Run Enabled Models (YOLO/ByteTrack/OCR)
    AI->>AI: Filter by Confidence & Polygon Zones
    alt Detection Matches Threshold & Zone
        AI->>S3: Upload Annotated & Raw Snapshot
        AI->>Redis: Enqueue `detection.raw` job
        Redis->>API: Consume `detection.raw`
        API->>API: Evaluate Custom Rules & Deduplicate
        API->>DB: Persist DetectionEvent + VehicleMovement
        API->>S3: Trigger FFmpeg Pre/Post Event Clip (if recording enabled)
        API->>UI: Emit Socket.IO `event.created` (tenant & camera-permission scoped)
        API->>Redis: Enqueue Notification Jobs (Email/WhatsApp/Webhook)
    end
```

---

## 4. Service Boundaries & Repository Structure

```text
Cameriq-AI/
├── apps/
│   ├── web/                  # Next.js 16, React, Tailwind, Shadcn UI, Zustand, TanStack Query
│   ├── api/                  # NestJS Control Plane, Prisma, BullMQ, Socket.IO, Swagger
│   └── mcp-server/           # Model Context Protocol server (permission-scoped tools)
├── services/
│   └── ai-engine/            # Python 3.12+, FastAPI, PyTorch, YOLO, ByteTrack, PaddleOCR, LangGraph
├── packages/
│   ├── shared-types/         # Shared TypeScript DTOs, Event schemas, Permission enums
│   ├── sdk-ts/               # Official TypeScript SDK
│   └── sdk-py/               # Official Python SDK
├── infra/
│   ├── docker/               # Dockerfiles & MediaMTX config
│   ├── prometheus/           # Scrape configs & alert rules
│   └── grafana/              # Pre-built dashboards
├── docs/                     # Phase 0 Architecture & Design Documentation
├── docker-compose.yml        # Full local & self-hosted stack
└── package.json              # Workspace root (pnpm / turbo)
```

---

## 5. Technology Selection Rationale

| Layer | Technology | Why Selected |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16, React, TypeScript, Tailwind, Shadcn UI | App Router SSR/RSC performance, accessible enterprise UI primitives, strict type safety. |
| **State & Data** | Zustand, TanStack Query, Socket.IO Client, HLS.js | Clean separation between client UI state (Zustand) and server cache (TanStack Query), low-latency WS alerts, universal browser HLS playback. |
| **Backend** | NestJS, TypeScript, Prisma, PostgreSQL | Modular DI architecture, first-class Swagger/OpenAPI, type-safe migrations, relational integrity for multi-tenant RBAC. |
| **Async & Cache** | Redis, BullMQ | Decouples high-throughput AI detections from DB writes, retries, and webhook/notification fan-out. |
| **AI / CV** | Python 3.12+, FastAPI, PyTorch, Ultralytics YOLO, ByteTrack, PaddleOCR, ONNX/TensorRT | Industry-standard CV ecosystem; ONNX/TensorRT enables CPU and GPU acceleration without code rewrites. |
| **Video** | MediaMTX, FFmpeg, GStreamer, RTSP/ONVIF, WebRTC/HLS | MediaMTX is lightweight, single-binary, handles RTSP→WebRTC/HLS transcoding-free remuxing at scale. |
| **LLM & Search** | LangGraph, OpenAI/Claude/Ollama abstraction, Qdrant | Stateful multi-step tool workflows with strict permission checks; Qdrant handles semantic/RAG search alongside PostgreSQL exact filters. |
| **Storage & Ops** | MinIO / S3, Docker Compose, Prometheus, Grafana | S3 API parity between Cloud (AWS S3) and Self-Hosted (MinIO); Docker Compose keeps self-hosting simple until scale warrants K8s. |
