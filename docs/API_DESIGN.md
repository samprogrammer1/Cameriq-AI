# API Design — Cameriq AI

## 1. Conventions

- **Base URL:** `/api/v1`
- **Documentation:** OpenAPI 3.1 / Swagger UI at `/api/docs`
- **Validation:** `class-validator` + `zod` schemas with strict DTO whitelisting (`forbidNonWhitelisted: true`)
- **Pagination:** Cursor-based (`cursor`, `limit`) for high-volume events; offset-based for admin tables.
- **Rate Limiting:** Redis-backed sliding window per IP, User, and Organization API Key.

---

## 2. REST API Surface

### Auth & Tenancy
- `POST /auth/register` — Create organization + owner account
- `POST /auth/login` — Issue JWT access + refresh tokens
- `POST /auth/refresh` — Rotate refresh token
- `POST /auth/logout` — Revoke refresh token
- `GET /auth/me` — Current user + resolved effective permissions summary

### Organizations, Sites & RBAC
- `GET/POST /sites` — Manage physical sites
- `GET/POST /buildings` — Manage buildings within sites
- `GET/POST /users` — Invite & manage organization users
- `GET/POST /roles` — Manage built-in & custom roles
- `PUT /cameras/:id/permissions` — Assign/override camera-level, temporary, or emergency permissions

### Cameras & Health
- `POST /cameras` — Register camera (encrypts credentials, validates SSRF)
- `POST /cameras/discover/onvif` — Trigger ONVIF LAN discovery (self-hosted/edge)
- `POST /cameras/:id/test-connection` — Verify RTSP/ONVIF reachability
- `GET /cameras` — List authorized cameras (paginated, filterable by site/status)
- `GET /cameras/:id` — Camera details (credentials masked)
- `POST /cameras/:id/stream-token` — Issue short-lived HLS/WebRTC playback token
- `GET /cameras/:id/health` — Latest AI Camera Doctor report & enhancement preview

### Camera AI Configuration
- `GET /ai-models` — List available CV models & manifests
- `GET /cameras/:id/ai-config` — Get per-camera model toggles, thresholds, polygons
- `PUT /cameras/:id/ai-config/:modelId` — Enable/disable model, set detection/exclusion polygons, schedules, FPS

### Events, Recordings & Vehicles
- `GET /events` — Filterable by `siteId`, `cameraId`, `eventType`, `severity`, `status`, `from`, `to`
- `GET /events/:id` — Event details + short-lived signed snapshot/clip URLs
- `PATCH /events/:id/status` — Transition `NEW → ACKNOWLEDGED | UNDER_REVIEW | RESOLVED | FALSE_POSITIVE`
- `GET/POST /vehicles` — Manage authorized/blocked vehicle plates
- `GET /vehicles/movements` — Entry/exit logs, dwell times, OCR confidence

### Rules, Notifications & Reports
- `GET/POST /rules` — Visual rule builder AST (`conditions_json`, `actions_json`)
- `GET /notifications` — Delivery logs & retry status
- `POST /reports/generate` — Trigger AI report (Daily, Weekly, Security, Safety, Vehicle, Camera Health)
- `GET /reports/:id` — Retrieve structured metrics + LLM summary

### AI Assistant & Natural Language Search
- `POST /assistant/chat` — Streaming LangGraph assistant (permission-scoped)
- `POST /search/natural` — Hybrid PostgreSQL + Qdrant semantic video event search

### Developer Platform
- `GET/POST/DELETE /api-keys` — Manage scoped API keys
- `GET/POST /webhooks` — Configure HMAC-SHA256 signed event webhooks

### Public Billing & Onboarding
- `GET /billing/plans` — Public active subscription packages, camera/user limits, and included AI models
- `POST /billing/inquiries` — Submit demo/onboarding inquiry from the public landing page

### Organization Entitlements & Custom Roles
- `GET /org/entitlements` — Returns `allowedPages`, `allowedActions`, `userActions`, and quota usage
- `PATCH /org/users/:userId` — Update user status (`ACTIVE`/`SUSPENDED`), role, or site scope
- `POST /org/roles` — Create custom role (capped by organization action entitlements)
- `PATCH /org/roles/:roleId` — Edit custom role name, description, and actions

### Event Snapshots
- `GET /events/:eventId/snapshot` — Stream captured/annotated JPEG snapshot image (enforces `VIEW_EVENTS` camera permission)

### Super Admin Provider Console (`/super-admin`)
- `POST /super-admin/login` — Authenticate Super Admin Owner
- `GET/POST/PATCH/DELETE /super-admin/plans` — Manage public packages, pricing, camera limits, and AI models
- `GET/POST /super-admin/organizations` & `PATCH /super-admin/organizations/:orgId/entitlements` — Provision organizations and toggle per-org AI models, dashboard pages, and actions
- `GET /super-admin/inquiries` & `PATCH /super-admin/inquiries/:id` — Manage landing page demo inquiries

---

## 3. Real-Time WebSocket Events (Socket.IO)

- **Auth:** JWT verified during Socket.IO handshake; socket joins `org:{orgId}` and authorized `camera:{cameraId}` rooms only.
- **Server → Client Events:**
  - `event.created` — New detection event matching user's camera permissions
  - `event.updated` — Status/acknowledgement change
  - `camera.status` — Online/Offline/Degraded transition
  - `notification.alert` — High-priority in-app alert

---

## 4. MCP Server Tool Contracts (`apps/mcp-server`)

All MCP tools authenticate via API Key or OAuth token and call the NestJS permission layer—never bypassing RBAC.

| Tool Name | Mode | Inputs | Output |
| :--- | :--- | :--- | :--- |
| `list_cameras` | Read-only | `siteId?`, `status?` | Authorized camera list + health |
| `get_camera_status` | Read-only | `cameraId` | Stream status, FPS, active AI models |
| `search_events` | Read-only | `query?`, `cameraId?`, `severity?`, `from?`, `to?` | Paginated verified detection events |
| `get_event_details` | Read-only | `eventId` | Metadata, OCR, signed snapshot URI |
| `get_vehicle_history` | Read-only | `plateNumber`, `from?`, `to?` | Entry/exit movements & dwell time |
| `get_daily_report` | Read-only | `date`, `siteId?` | Structured counts + summary |
| `get_camera_health` | Read-only | `cameraId` | Camera Doctor metrics & recommendations |
| `search_video_events` | Read-only | `naturalQuery`, `limit?` | Hybrid semantic + structured matches |
