# Deployment Architecture — Cameriq AI

## 1. Deployment Modes

Cameriq AI supports **Cloud SaaS**, **Self-Hosted**, and **Hybrid Edge-to-Cloud** from the same codebase using environment-driven configuration.

```mermaid
flowchart LR
    subgraph SelfHosted["Self-Hosted / Edge Site (Docker Compose)"]
        E_CAM["Local Cameras / NVR"] --> E_MTX["MediaMTX"]
        E_MTX --> E_AI["Python AI Engine (GPU/CPU)"]
        E_AI --> E_API["NestJS API"]
        E_API --> E_DB["PostgreSQL + Redis + MinIO"]
    end

    subgraph Cloud["Cloud SaaS (AWS / Managed Infra)"]
        C_WEB["Next.js 16 Dashboard"]
        C_API["NestJS Control Plane"]
        C_AI["GPU AI Worker Pool"]
        C_DB["Managed RDS + ElastiCache + S3 + Qdrant"]
    end

    E_API -.->|"Hybrid Mode: Approved Event Metadata & Thumbnails Only"| C_API
```

---

## 2. Mode Comparison

| Aspect | Cloud SaaS | Self-Hosted (Docker Compose) | Hybrid (Edge + Cloud) |
| :--- | :--- | :--- | :--- |
| **Video Processing** | Cloud GPU Workers (via VPN/Edge Tunnel) | Local GPU/CPU Server | Local Edge Server (zero raw video upload) |
| **Object Storage** | AWS S3 | MinIO (S3-compatible) | Local MinIO + optional Cloud thumbnail sync |
| **Database** | Managed PostgreSQL + Redis + Qdrant | Containerized PostgreSQL + Redis + Qdrant | Local cache + Cloud Central DB |
| **SSRF Policy** | Private IPs blocked on API | Local CCTV subnets allowlisted | Edge allows LAN; Cloud blocks private IPs |

---

## 3. Infrastructure Stack (Docker Compose First)

We deliberately avoid Kubernetes in Phases 1–9 to keep self-hosted installation simple (`docker compose up -d`). Services:
1. `web` (Next.js 16)
2. `api` (NestJS)
3. `ai-engine` (Python 3.12 FastAPI — CPU or NVIDIA Container Toolkit GPU profile)
4. `mediamtx` (RTSP / WebRTC / HLS)
5. `postgres` (PostgreSQL 16)
6. `redis` (Redis 7)
7. `qdrant` (Qdrant Vector DB)
8. `minio` (S3-compatible object storage)
9. `prometheus` + `grafana` (Observability profile)

---

## 4. Secrets, Health Checks & Backups

- **Secrets:** Never committed to Git. `.env.example` documents all required keys (`JWT_SECRET`, `CAMERA_ENCRYPTION_KEY`, `S3_ACCESS_KEY`, `LLM_API_KEY`).
- **Health Checks:** `/health/live` and `/health/ready` on NestJS and FastAPI; Docker Compose `healthcheck` gates startup ordering.
- **Backups:** Automated `pg_dump` + MinIO `mc mirror` cron scripts documented for self-hosted operators; RDS automated snapshots for Cloud SaaS.
