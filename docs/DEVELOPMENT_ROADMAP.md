# Development Roadmap — Cameriq AI

## Phase Progression

```mermaid
flowchart LR
    P0["Phase 0: Architecture & Docs"] --> P1["Phase 1: Platform Foundation"]
    P1 --> P2["Phase 2: Camera Management"]
    P2 --> P3["Phase 3: Core Computer Vision"]
    P3 --> P4["Phase 4: Events & Notifications"]
    P4 --> P5["Phase 5: Vehicle Intelligence"]
    P4 --> P6["Phase 6: Industrial & Safety AI"]
    P5 --> P7["Phase 7: LLM & NL Search"]
    P6 --> P7
    P7 --> P8["Phase 8: Developer Platform & MCP"]
    P8 --> P9["Phase 9: SaaS & Self-Hosted"]
    P9 --> P10["Phase 10: Production Hardening"]
```

---

## Detailed Phase Breakdown & Verification Gates

### Phase 0: Architecture & Planning *(Current)*
- **Deliverables:** 10 architecture & design documents in `docs/`, Mermaid diagrams, ERD, API contracts, security model.
- **Gate:** Complete documentation review before scaffolding code.

### Phase 1: Platform Foundation
- **Deliverables:** Monorepo (`apps/web`, `apps/api`, `services/ai-engine`, `packages/shared-types`), Docker Compose (PostgreSQL, Redis, MinIO, Qdrant, MediaMTX), Prisma schema & initial migrations, Auth (JWT + Argon2id), Multi-tenant Orgs/Sites/Users, 5-level RBAC core, Next.js 16 shell with dark/light theme & Auth pages.
- **Gate:** Type-check passes, Prisma migration clean, auth & RBAC unit/integration tests pass.

### Phase 2: Camera Management
- **Deliverables:** Camera CRUD, AES-256-GCM credential encryption, SSRF validator, RTSP connection tester, ONVIF discovery adapter, MediaMTX stream integration, signed HLS/WebRTC playback tokens, Camera-level permission overrides UI & backend guards.
- **Gate:** Camera registration, credential masking, SSRF unit tests, and live preview verified.

### Phase 3: Core Computer Vision
- **Deliverables:** Python FastAPI AI engine, `BaseVisionModel` registry, ONNX/PyTorch/TensorRT runtime loader, Person, Vehicle, Fire, Smoke, and Plate Detection models, Per-camera AI config (confidence, FPS, polygon zones), Video upload & simulation mode.
- **Gate:** Inference pipeline unit tests + verified detections on sample video clips.

### Phase 4: Events & Notifications
- **Deliverables:** Redis/BullMQ `detection.raw` pipeline, Event Engine (`NEW → RESOLVED`), S3/MinIO snapshot & FFmpeg pre/post-event clip extraction, Socket.IO real-time alerts, Notification Engine (In-App, WS, Email, Webhook, WhatsApp/SMS interfaces), Event & Live Monitoring UI.
- **Gate:** End-to-end video → detection → DB event → WS alert → UI render verified.

### Phase 5: Vehicle Intelligence
- **Deliverables:** ByteTrack vehicle tracking, PaddleOCR plate reading, entry/exit line-crossing deduplication, Authorized/Unknown vehicle lists, parking occupancy & dwell time analytics.
- **Gate:** Line-crossing & deduplication tests pass; Vehicle Intelligence dashboard operational.

### Phase 6: Industrial & Worker Safety Intelligence + Camera Doctor
- **Deliverables:** PPE detection (helmet, vest, gloves, glasses), Fall detection, Restricted machinery zones, Manufacturing defect inspection module (calibrated station mode), AI Camera Doctor health scoring & non-destructive enhancement previews.
- **Gate:** Safety & Camera Doctor tests pass with explicit guardrail assertions.

### Phase 7: LLM Platform & Natural Language Search
- **Deliverables:** Interchangeable LLM provider abstraction (OpenAI, Claude, Ollama), LangGraph multi-step assistant with permission-scoped tools, Qdrant hybrid semantic + PostgreSQL exact video search, AI Report Generator.
- **Gate:** Assistant permission-isolation tests pass (never leaks unauthorized cameras).

### Phase 8: Developer Platform & MCP
- **Deliverables:** Scoped API Keys, HMAC-signed Webhooks, TypeScript SDK (`packages/sdk-ts`), Python SDK (`packages/sdk-py`), MCP Server (`apps/mcp-server`), Developer Docs.
- **Gate:** SDK & MCP integration tests pass against live API.

### Phase 9: SaaS & Self-Hosted Deployment
- **Deliverables:** Configurable Subscription plans & usage metering, Cloud SaaS vs Self-Hosted Docker Compose profiles, Hybrid Edge-to-Cloud sync protocol, Backup/restore scripts.
- **Gate:** Full stack boots cleanly via `docker compose up` from clean environment.

### Phase 10: Production Hardening
- **Deliverables:** Security audit (SSRF, RBAC bypass, IDOR), multi-stream load testing, Prometheus + Grafana dashboards, AI accuracy benchmarking, Disaster Recovery runbooks.
- **Gate:** All automated test suites, load benchmarks, and security checks pass.

---

## Implemented Platform Capabilities Summary
- **Public SaaS Landing & Login:** Play Next.js design (`/` and `/login`), live `SubscriptionPlan` pricing cards, camera/user limits, and `DemoInquiry` submission.
- **Super Admin Provider Console (`/super-admin`):** TailAdmin console for Package CRUD, Demo Inquiries, Client Organization Provisioning, and full-page Access & Limits management (per-model, per-page, and per-action toggles).
- **Multi-Tenant Organization Dashboard (`/dashboard/*`):** TailAdmin shell with role- & page-filtered `AppSidebar`, `DashboardLayout` route guard, hydrated session persistence, plain-English custom role creation/editing (`PATCH /org/roles/:roleId`), YellowGuard AI, ExtinguisherGuard AI, WebRTC live streaming with bounding boxes, and JPEG snapshot evidence capture + modal viewer (`GET /events/:eventId/snapshot`).
