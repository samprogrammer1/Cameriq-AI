# Product Requirements Document (PRD) — Cameriq AI

**Version:** 1.0 (Phase 0)  
**Product Name:** Cameriq AI — Universal AI Video Intelligence Platform  
**Status:** Architecture & Planning Complete  

---

## 1. Executive Summary & Vision

**Cameriq AI** transforms existing CCTV cameras, IP cameras, DVRs, and NVRs into a unified, enterprise-grade AI surveillance, operational analytics, and automation ecosystem—without requiring customers to replace functional camera hardware.

Unlike traditional Video Management Systems (VMS) that only record footage, or hardware-locked cloud cameras that force proprietary hardware purchases, Cameriq AI provides a **hardware-agnostic, multi-tenant SaaS and self-hosted software platform** with modular Computer Vision, Camera Health Diagnostics ("Camera Doctor"), an explainable LangGraph AI Assistant, and developer-first APIs/SDKs/MCP tools.

---

## 2. Target Industries & Extensibility

### Initial Target Industries (10)
1. **Manufacturing Factories** — PPE compliance, machine zone safety, surface/product defect inspection (with calibrated dedicated cameras), material movement.
2. **Warehouses** — Forklift/vehicle movement, loading dock activity, after-hours intrusion, fire/smoke early warning.
3. **Handicraft Manufacturing** — Production area monitoring, worker safety, scratch/crack/paint/missing-component inspection on dedicated inspection stations.
4. **Retail Shops** — Occupancy counting, loitering, unattended object detection, after-hours security.
5. **Residential Homes** — Perimeter intrusion, vehicle arrival/departure, fall detection for elderly care.
6. **Parking Facilities** — License plate recognition (ANPR/OCR), entry/exit tracking, authorized vehicle lists, occupancy & dwell time.
7. **Hospitals** — Fall detection, restricted zone monitoring (pharmacy/ICU), crowd/waiting area occupancy.
8. **Construction Sites** — Helmet/vest/gloves/glasses detection, restricted machinery zones, perimeter security.
9. **Offices** — Access/door monitoring, after-hours activity, occupancy analytics.
10. **Logistics Facilities** — Truck entry/exit logs, gate ANPR, yard vehicle dwell time, loading bay monitoring.

### Industry Extensibility Model
Industries are **not hardcoded** into separate codebases. Each industry maps to a **Solution Pack** (a curated preset of AI models, default zone templates, rule templates, and report schemas) built on top of the same core primitives: `Organization → Site → Building → Floor → Camera → AI Config → Rules → Events`. Adding a new industry (e.g., agriculture, mining, ports) requires only new model weights/configs and rule/report templates.

---

## 3. User Personas

| Persona | Primary Responsibilities | Key Needs |
| :--- | :--- | :--- |
| **Organization Owner / Admin** | Billing, tenant setup, SSO/users, global policies | Tenant isolation, usage visibility, audit logs |
| **Security Manager** | Live monitoring, incident triage, alert rules | Low-latency alerts, clip evidence, camera health |
| **HR / Compliance Manager** | Safety incidents, restricted access audits | Scoped AI event access without full camera feed exposure |
| **Production / Plant Manager** | Line uptime, material flow, PPE compliance | Shift reports, zone analytics, ERP webhooks |
| **Site Supervisor** | Day-to-day floor response | Mobile-friendly alerts, quick acknowledgement |
| **Viewer / Operator** | Watch assigned live feeds | Clean multi-camera grid, PTZ/playback where permitted |
| **Integrations Developer** | Connect ERP, Slack, Grafana, custom apps | REST API, TS/Python SDKs, Webhooks, MCP server |

---

## 4. Core Functional Requirements

### 4.1 Camera Management System
- **Connection Methods:** RTSP URL, ONVIF discovery & profile binding, IP Camera, compatible NVR/DVR sub-streams/main-streams, local video stream, and video file upload (for testing/evaluation).
- **Analog CCTV Support:** Supported via compatible DVR/NVR RTSP stream outputs or local edge gateways—never assuming direct analog-to-IP connection.
- **Metadata:** Name, ID, Organization ID, Site ID, Building, Floor, Location, Camera Type, IP Address, RTSP URL (encrypted), Credentials (encrypted), Resolution, FPS, Stream Status, AI Processing Status, Health Status, Enabled AI Models.
- **Security:** AES-256-GCM encrypted credentials at rest; credentials never returned to frontend; URL validation & SSRF protection; connection testing endpoint; continuous health monitoring.

### 4.2 Per-Camera AI Configuration
- Independent toggle per AI model per camera (e.g., Cam 1: Fire+Smoke+Person; Cam 2: Vehicle+ANPR; Cam 3: PPE+Intrusion; Cam 4: Recording-only).
- Configurable confidence thresholds, processing FPS, event severity overrides, and active schedules (e.g., after-hours only).
- **Visual Zone Editor:** Polygon drawing on camera preview for **Detection Zones** (inclusion) and **Exclusion Zones** (masking).

### 4.3 Granular User Management & Permissions
- **Built-in Roles:** Organization Owner, Organization Admin, Security Manager, HR Manager, Production Manager, Supervisor, Viewer, plus Custom Roles.
- **5-Level Hierarchy:** Organization → Site → Camera → Feature → Action (`View Live Stream`, `View Recordings`, `Download Recordings`, `Delete Recordings`, `View AI Events`, `Configure AI Models`, `Configure Camera`, `Configure Alerts`, `Manage Users`, `Share Camera Access`, `View Analytics`, `Export Reports`).
- **Advanced Access Controls:** Temporary/expiring permissions, time-of-day windows, explicit camera overrides over role inheritance, and emergency break-glass access with mandatory audit logging.
- **Zero-Trust Enforcement:** All checks enforced server-side across REST, Socket.IO, HLS/WebRTC streams, MCP tools, and the AI Assistant.

### 4.4 Computer Vision Modules (A–F)
Every model implements a versioned manifest (`model_id`, `name`, `version`, `category`, `supported_input`, `hardware_requirements`, `confidence_threshold`, `inference_config`, `license`, `enabled`).
- **A. Fire & Environmental Safety:** Fire, Smoke, Spark, Flood/Water Accumulation, Abnormal Visual Activity, Thermal Camera integration.
- **B. Vehicle Intelligence:** Car/Truck/Bus/Motorcycle detection, counting, ByteTrack tracking, Number Plate detection + PaddleOCR, entry/exit line-crossing (deduplicated), vehicle history, authorized/unknown vehicle lists, parking occupancy, dwell time.
- **C. Human Detection:** Person detection/counting/tracking, fall detection, restricted area, loitering, crowd detection, working area occupancy.
- **D. Worker Safety:** Helmet, safety vest, gloves, safety glasses, restricted machinery zone, unsafe proximity.
- **E. Security:** Intrusion, boundary crossing, after-hours activity, unattended object, object removal, door monitoring, restricted zone monitoring.
- **F. Handicraft & Manufacturing:** Production area monitoring, machine area monitoring, material movement, warehouse monitoring, product/surface scratch/crack/paint/missing-component defect detection (calibrated stations).

### 4.5 AI Camera Doctor (Image Quality & Diagnostics)
- Evaluates resolution, brightness, blur, noise, motion blur, over/underexposure, low-light visibility, camera obstruction, FPS, and stream stability.
- Generates actionable health reports and non-destructive enhancement previews (e.g., Zero-DCE / Real-ESRGAN / deblurring).
- **Evidence Integrity:** Original footage is always preserved; enhanced frames are stored separately and clearly labeled.

### 4.6 Event Management & Notification Engine
- **Event Lifecycle:** `New` → `Acknowledged` → `Under Review` → `Resolved` | `False Positive`.
- **Evidence:** Automatic snapshot capture and pre/post-event video clip generation (when recording is enabled) with immutable audit trail.
- **Notifications:** In-App, WebSocket, Email, WhatsApp Business, SMS, Webhooks—driven by configurable rule conditions with delivery logs and retry handling.

### 4.7 LLM Assistant, Natural Language Video Search & AI Reporting
- **LangGraph Assistant:** Multi-step tool-calling agent (database queries, event search, camera status, report generation, clip retrieval) with RAG over Qdrant and organization/user-permission scoping. Never executes arbitrary SQL.
- **Natural Language Video Search:** Combines structured PostgreSQL filters (time, camera, event type, OCR plate) with Qdrant semantic embeddings.
- **AI Reporting:** Daily, Weekly, Monthly, Vehicle, Security, Fire, Worker Safety, Camera Health, and Production reports—explicitly separating verified detections from LLM-generated summaries.

### 4.8 Custom Rule Builder, Developer Platform & MCP Server
- **Visual Rule Builder:** `IF (AND/OR conditions on Camera, Object, Zone, Time, Confidence) THEN (Check List / Create Event / Notify / Webhook)`.
- **Developer Platform:** REST API (OpenAPI/Swagger), scoped API Keys, HMAC-signed Webhooks, TypeScript SDK, Python SDK.
- **MCP Server:** Exposes permission-enforced read-only tools (`list_cameras`, `get_camera_status`, `search_events`, `get_event_details`, `get_vehicle_history`, `get_daily_report`, `get_camera_health`, `search_video_events`) for external AI agents.

---

## 5. Non-Functional Requirements & Guardrails

1. **Performance:** Sub-second WebSocket alert delivery after inference; configurable frame sampling (e.g., 1–15 FPS) to scale across CPU/GPU nodes.
2. **Reliability:** Automatic RTSP reconnection with exponential backoff; stream circuit breakers; dead-letter queues in BullMQ.
3. **Deployment Parity:** Identical codebase supports Cloud SaaS, Self-Hosted (Docker Compose), and Hybrid Edge-to-Cloud.
4. **Scientific & Ethical Guardrails:**
   - Standard RGB cameras **never** claim temperature or gas concentration measurement.
   - Image enhancement **never** fabricates license plate characters or visual evidence.
   - No biometric facial recognition or criminal intent inference from appearance.
   - Audio recording is **disabled by default**.
   - Precision manufacturing defect inspection requires calibrated cameras and lighting—never promised on arbitrary wide-angle security feeds.
   - No fake AI detections in production pipelines; simulation/recorded-video testing modes are explicitly labeled.
