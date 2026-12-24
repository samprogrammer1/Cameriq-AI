# Cameriq AI — Universal AI Video Intelligence Platform

**Cameriq AI** turns existing CCTV cameras, IP cameras, DVRs, and NVRs into an intelligent safety, surveillance, and analytics ecosystem — without replacing your existing camera hardware.

Designed for **factories, warehouses, logistics hubs, retail stores, hospitals, offices, construction sites, and parking facilities**, Cameriq AI runs modular Computer Vision models, real-time alerts with annotated snapshots, multi-tenant organization isolation, and a permission-scoped **LangGraph AI Assistant**.

---

## Key Capabilities

- **Works with Existing CCTV & NVRs:** Connect via RTSP, ONVIF discovery, NVR channels, or local test streams using MediaMTX & FFmpeg (WebRTC + HLS low-latency live wall).
- **Per-Camera AI Configuration:** Enable or disable AI models independently on each camera, adjust sensitivity & scan speed, and draw monitored/ignore polygon zones.
- **Industrial & Safety AI Modules:**
  - **Fire & Smoke Detection** — Multi-frame flame chromaticity + halo + flicker gating with persistent siren & annotated JPEG snapshots.
  - **YellowGuard AI** — Yellow floor-line, emergency exit, and pathway obstruction monitoring with duration tracking.
  - **ExtinguisherGuard AI** — Visual presence, obstruction, and clearance-zone monitoring for fire extinguishers.
  - **Vehicle Intelligence & ANPR** — Vehicle detection, license plate OCR, authorized vehicle lists, and entry/exit logs.
  - **Worker Safety (PPE) & Human Analytics** — Helmet, vest, restricted-zone, and occupancy monitoring.
- **LangGraph AI Assistant & Natural Language Search:** Ask questions in plain English (*"Show all fire alerts today"*, *"Which cameras are offline?"*) — strictly scoped to the user's authorized cameras.
- **Super Admin Provider Console (`/super-admin`):**
  - Manage public **Packages & Pricing** (reflected live on the Landing Page `/`).
  - Review **Demo Inquiries** submitted from the Landing Page.
  - Provision client organizations and toggle **per-organization AI models, dashboard pages, and capabilities**.
- **Multi-Site Team & Role Management (`/dashboard/users`):**
  - Organization owners can create separate staff accounts for different plant/site locations, customize default roles (`HR Manager`, `Security Manager`, `Supervisor`, etc.), or build custom roles within their package limits.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React, TypeScript, Tailwind CSS v4, TanStack Query, Zustand, Socket.IO Client, HLS.js |
| **Backend API** | NestJS, TypeScript, PostgreSQL, Prisma ORM, Redis, BullMQ, Socket.IO, JWT Auth, Swagger / OpenAPI |
| **AI & Computer Vision** | Python 3.12+, FastAPI, OpenCV, PyTorch, Ultralytics YOLO, ONNX Runtime, PaddleOCR, ByteTrack, NumPy |
| **LLM & Search** | LangGraph, LangChain, OpenAI / Anthropic / Ollama provider abstraction, Qdrant, MCP Server |
| **Video & Storage** | MediaMTX (WebRTC / RTSP / HLS), FFmpeg, MinIO / S3-compatible object storage |

---

## Quick Start Guide

### 1. Prerequisites
- **Node.js** `>= 20.0.0`
- **Python** `3.12+` (for `services/ai-engine`)
- **Docker & Docker Compose** (for PostgreSQL, Redis, MediaMTX, MinIO, Qdrant)

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
Update `DATABASE_URL`, `JWT_ACCESS_SECRET`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, and `CAMERA_CREDENTIAL_SECRET` in `.env` before running in production.

### 3. Start Infrastructure Services
```bash
docker compose up -d
```

### 4. Install Dependencies & Setup Database
```bash
npm install
npx prisma db push --schema=apps/api/prisma/schema.prisma
npx prisma generate --schema=apps/api/prisma/schema.prisma
npm run prisma:seed --workspace=apps/api
```

### 5. Run the Platform
Open separate terminals for each service:

```bash
# Terminal 1 — NestJS Backend API (http://localhost:4000)
npm run dev:api

# Terminal 2 — Next.js Frontend (http://localhost:3000)
npm run dev:web

# Terminal 3 — Python AI Engine (http://localhost:8000)
cd services/ai-engine
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

---

## How to Use (Non-Technical Walkthrough)

1. **Public Landing Page (`http://localhost:3000`):**
   - Visitors see available packages, camera limits, user limits, and included AI models, and can submit a **Request Organization Demo** form.
2. **Super Admin Console (`http://localhost:3000/super-admin`):**
   - Sign in with your `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`.
   - View **Demo Inquiries** from the landing page, create or edit **Packages & Pricing**, and **Provision Client Organizations**.
   - Click **Manage Access** on any organization to enable/disable individual **AI Models**, **Dashboard Pages**, and **Team Capabilities**.
3. **Client Organization Console (`http://localhost:3000/login`):**
   - Organization Owners sign in with the credentials provisioned by Super Admin.
   - Go to **Cameras** to add CCTV/NVR streams (RTSP/ONVIF) and configure AI models & monitored polygon zones per camera.
   - Go to **Users & Permissions** to create staff logins for different sites/locations and customize roles.
   - Go to **Events & Alerts** to view real-time alerts, inspect **annotated snapshot photos** (with bounding-box markings), and mark incidents as *Acknowledged*, *Resolved*, or *Wrong Alert*.

---

## Running Tests & Verification

```bash
# Backend typecheck, build, and Jest unit tests
npm run typecheck --workspace=apps/api
npm run build --workspace=apps/api
npm run test --workspace=apps/api

# Frontend typecheck and production build
npm run typecheck --workspace=apps/web
npm run build --workspace=apps/web
```

---

## Detailed Documentation (`docs/`)

Every architectural and engineering decision is documented in the `docs/` directory:

| Document | Description |
| :--- | :--- |
| [Product Requirements](docs/PRODUCT_REQUIREMENTS.md) | Target industries, functional requirements, and non-functional goals |
| [System Architecture](docs/SYSTEM_ARCHITECTURE.md) | End-to-end architecture, service boundaries, and Mermaid diagrams |
| [Database Design](docs/DATABASE_DESIGN.md) | Normalized PostgreSQL / Prisma schema, multi-tenancy, and indexing |
| [AI Model Architecture](docs/AI_MODEL_ARCHITECTURE.md) | Modular versioned CV pipelines, FireGuard, YellowGuard, ExtinguisherGuard |
| [Video Processing Architecture](docs/VIDEO_PROCESSING_ARCHITECTURE.md) | RTSP/ONVIF ingestion, MediaMTX, FFmpeg, frame sampling & snapshots |
| [Security Architecture](docs/SECURITY_ARCHITECTURE.md) | JWT auth, 5-level RBAC, SSRF protection, credential encryption |
| [API Design](docs/API_DESIGN.md) | REST endpoints, Socket.IO real-time events, and MCP Server tools |
| [Deployment Architecture](docs/DEPLOYMENT_ARCHITECTURE.md) | Cloud SaaS, Self-Hosted Docker Compose, and Hybrid Edge-to-Cloud setup |
| [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md) | Phased delivery roadmap and implemented capabilities |
| [Competitive Differentiation](docs/COMPETITIVE_DIFFERENTIATION.md) | Product positioning and key industrial advantages |
