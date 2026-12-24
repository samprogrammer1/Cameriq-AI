# Security & Privacy Architecture — Cameriq AI

## 1. Zero-Trust Security Principles

1. **Never trust client-supplied permissions or tenant IDs.** All `organization_id`, role, site, and camera checks are resolved server-side from verified JWTs or API key hashes.
2. **Defense-in-Depth Enforcement:** Identical authorization policy engine guards REST APIs, Socket.IO rooms, MediaMTX stream tokens, S3 signed URLs, LangGraph LLM tools, and the MCP server.
3. **Least Privilege & Auditability:** Every administrative action, permission override, emergency access, and evidence download is recorded in an append-only `audit_logs` table.

---

## 2. Authentication & Session Management

- **Password Hashing:** Argon2id (with bcrypt fallback support if needed) + per-user salt.
- **JWT Strategy:** Short-lived Access Token (`15m`, RS256/HS256) + Rotating Refresh Token (`7d`, stored hashed in Redis/PostgreSQL with reuse detection).
- **API Keys:** Prefix-identifiable (`cmq_live_...`), SHA-256 hashed at rest, scoped to specific permissions and optional IP allowlists.

---

## 3. 5-Level Granular Permission Evaluation

```mermaid
flowchart TD
    REQ["Incoming Request (User + Resource + Action)"] --> TENANT{"Tenant Match?"}
    TENANT -->|No| DENY["403 Forbidden"]
    TENANT -->|Yes| OVERRIDE{"Explicit Camera Override?"}
    OVERRIDE -->|DENY| DENY
    OVERRIDE -->|ALLOW + Valid Time/Expiry| ALLOW["200 Authorized + Audit if Emergency"]
    OVERRIDE -->|None| ROLE["Evaluate User Roles (Org / Site Scoped)"]
    ROLE -->|Has Permission & Active Window| ALLOW
    ROLE -->|Missing| DENY
```

### Supported Dimensions
1. **Organization Level:** Owner, Admin, Custom Org Roles.
2. **Site Level:** Site-scoped roles (e.g., Production Manager for Plant B only).
3. **Camera Level:** Explicit `ALLOW` or `DENY` per `(user_id, camera_id, permission_id)`.
4. **Feature & Action Level:** `VIEW_LIVE`, `VIEW_RECORDINGS`, `DOWNLOAD_RECORDINGS`, `DELETE_RECORDINGS`, `VIEW_EVENTS`, `CONFIGURE_AI`, `CONFIGURE_CAMERA`, `CONFIGURE_ALERTS`, `MANAGE_USERS`, `SHARE_CAMERA`, `VIEW_ANALYTICS`, `EXPORT_REPORTS`.
5. **Temporal & Emergency Controls:** `expires_at` for temporary contractor/auditor access, `schedule_cron` for shift-based access, and `is_emergency` break-glass access requiring a written `reason` and triggering immediate admin audit alerts.

---

## 4. Camera Credential & SSRF Protection

### 4.1 Credential Encryption
- RTSP URLs, usernames, and passwords are encrypted using **AES-256-GCM** with a master KEK/DEK envelope (`key_version`, `iv`, `auth_tag` stored in `camera_credentials`).
- **Credentials are never serialized to any frontend DTO or log.** Only masked representations (e.g., `rtsp://***@192.168.1.50:554/stream1`) are returned to authorized admins.

### 4.2 SSRF Prevention
When registering or testing a camera URL:
1. Only allow `rtsp://`, `rtsps://`, `http://` (ONVIF), `https://` schemes.
2. Resolve DNS before connecting; block cloud metadata IPs (`169.254.169.254`), loopback (`127.0.0.0/8`), and link-local addresses.
3. In **Cloud SaaS** mode, block RFC1918 private IPs (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) unless routed via an authenticated Edge Gateway. In **Self-Hosted** mode, private LAN ranges are explicitly allowlisted for local CCTV/NVR subnets.

---

## 5. LLM & MCP Security

- **No Arbitrary SQL:** The LangGraph AI Assistant only invokes typed, parameterized NestJS/Python service tools.
- **Permission Inheritance:** Every tool call receives the authenticated `user_id` and `organization_id` context; unauthorized cameras are filtered out *before* data reaches the LLM context window.
- **MCP Confirmation:** Read-only tools are exposed by default; any future state-changing tool requires explicit confirmation and elevated scopes.

---

## 6. Privacy by Design

- **Audio Recording:** Disabled by default across all camera profiles.
- **No Biometric Profiling:** No facial recognition databases or appearance-based intent classification.
- **Data Retention:** Configurable per-organization TTL (`retention_days`) with automated lifecycle deletion in PostgreSQL and S3/MinIO.
