# Database Design — Cameriq AI

## 1. Design Principles

1. **Strict Multi-Tenant Isolation:** Every tenant-owned table carries `organization_id` (indexed) and is enforced at the repository/Prisma middleware layer.
2. **Normalized Relational Core:** PostgreSQL stores all authoritative state—organizations, RBAC, cameras, encrypted credentials, AI configs, events, vehicles, rules, billing, and audit logs.
3. **Soft Deletion:** Critical entities (`organizations`, `users`, `sites`, `cameras`, `detection_events`) use `deleted_at` timestamps to preserve audit integrity.
4. **Vector Separation:** Qdrant stores embeddings (`event_embeddings`, `document_chunks`) keyed by `organization_id`, `camera_id`, and `event_id`—never replacing PostgreSQL for exact filtering.

---

## 2. Entity-Relationship Diagram (Core Domain)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ SITES : has
    ORGANIZATIONS ||--o{ USERS : employs
    ORGANIZATIONS ||--o{ ROLES : defines
    ORGANIZATIONS ||--o{ SUBSCRIPTIONS : subscribes
    ORGANIZATIONS ||--o{ API_KEYS : issues
    ORGANIZATIONS ||--o{ INTEGRATIONS : configures

    SITES ||--o{ BUILDINGS : contains
    SITES ||--o{ CAMERAS : hosts
    BUILDINGS ||--o{ CAMERAS : locates

    CAMERAS ||--|| CAMERA_CREDENTIALS : secures
    CAMERAS ||--o{ CAMERA_AI_CONFIGS : runs
    CAMERAS ||--o{ CAMERA_PERMISSIONS : restricts
    CAMERAS ||--o{ DETECTION_EVENTS : emits
    CAMERAS ||--o{ VIDEO_RECORDINGS : stores
    CAMERAS ||--o{ VEHICLE_MOVEMENTS : tracks

    AI_MODELS ||--o{ MODEL_VERSIONS : versions
    AI_MODELS ||--o{ CAMERA_AI_CONFIGS : configures

    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : grants
    ROLES ||--o{ ROLE_PERMISSIONS : bundles
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : maps
    USERS ||--o{ CAMERA_PERMISSIONS : overrides

    DETECTION_EVENTS ||--o{ EVENT_SNAPSHOTS : captures
    DETECTION_EVENTS ||--o{ NOTIFICATIONS : triggers
    VEHICLE_RECORDS ||--o{ VEHICLE_MOVEMENTS : logs

    USERS ||--o{ AI_CONVERSATIONS : starts
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
```

---

## 3. Schema Specification (PostgreSQL + Prisma)

### 3.1 Tenancy & Organization Hierarchy
- **`organizations`**: `id (UUID PK)`, `name`, `slug (unique)`, `industry_type`, `deployment_mode (CLOUD|SELF_HOSTED|HYBRID)`, `retention_days`, `created_at`, `updated_at`, `deleted_at`.
- **`sites`**: `id`, `organization_id (FK)`, `name`, `timezone`, `address`, `created_at`, `deleted_at`.
- **`buildings`**: `id`, `organization_id (FK)`, `site_id (FK)`, `name`, `floors_count`, `created_at`.

### 3.2 Identity & 5-Level RBAC / ABAC
- **`users`**: `id`, `organization_id (FK)`, `email (unique per org)`, `password_hash`, `full_name`, `status (ACTIVE|SUSPENDED)`, `last_login_at`, `created_at`, `deleted_at`.
- **`roles`**: `id`, `organization_id (FK, nullable for system roles)`, `name`, `slug`, `is_system`, `description`.
- **`permissions`**: `id`, `resource (ORG|SITE|CAMERA|FEATURE)`, `action` (`VIEW_LIVE`, `VIEW_RECORDINGS`, `DOWNLOAD_RECORDINGS`, `DELETE_RECORDINGS`, `VIEW_EVENTS`, `CONFIGURE_AI`, `CONFIGURE_CAMERA`, `CONFIGURE_ALERTS`, `MANAGE_USERS`, `SHARE_CAMERA`, `VIEW_ANALYTICS`, `EXPORT_REPORTS`).
- **`role_permissions`**: `role_id (FK)`, `permission_id (FK)`, `scope_level`.
- **`user_roles`**: `id`, `user_id (FK)`, `role_id (FK)`, `site_id (FK nullable)`, `expires_at (nullable)`.
- **`camera_permissions`**: `id`, `organization_id (FK)`, `user_id (FK)`, `camera_id (FK)`, `permission_id (FK)`, `effect (ALLOW|DENY)`, `schedule_cron (nullable)`, `expires_at (nullable)`, `is_emergency (bool)`, `granted_by`, `reason`.

### 3.3 Camera Management & AI Configuration
- **`cameras`**: `id`, `organization_id (FK)`, `site_id (FK)`, `building_id (FK nullable)`, `floor`, `location_label`, `name`, `camera_type (RTSP|ONVIF|NVR_CHANNEL|LOCAL|UPLOAD)`, `ip_address`, `resolution`, `fps`, `stream_status (ONLINE|OFFLINE|DEGRADED|CONNECTING)`, `ai_status (ACTIVE|PAUSED|DISABLED|ERROR)`, `health_score`, `last_seen_at`, `created_at`, `deleted_at`.
- **`camera_credentials`**: `id`, `camera_id (FK unique)`, `encrypted_rtsp_url`, `encrypted_username`, `encrypted_password`, `key_version`, `iv`, `auth_tag`, `updated_at`.
- **`ai_models`**: `id`, `slug (unique)`, `name`, `category (FIRE_SAFETY|VEHICLE|HUMAN|PPE|SECURITY|MANUFACTURING|QUALITY)`, `description`, `license_type`, `is_active`.
- **`model_versions`**: `id`, `model_id (FK)`, `version`, `runtime (PYTORCH|ONNX|TENSORRT)`, `hardware_req`, `default_confidence`, `manifest_json`, `released_at`.
- **`camera_ai_configs`**: `id`, `organization_id (FK)`, `camera_id (FK)`, `model_id (FK)`, `enabled (bool)`, `confidence_threshold`, `processing_fps`, `detection_zones (JSONB polygons)`, `exclusion_zones (JSONB polygons)`, `schedule_json (JSONB)`, `severity_override`, `model_params (JSONB)`, `updated_at`. *(Unique: `camera_id, model_id`)*

### 3.4 Events, Evidence & Recordings
- **`detection_events`**: `id`, `organization_id (FK)`, `site_id (FK)`, `camera_id (FK)`, `model_id (FK)`, `model_version_id (FK)`, `event_type`, `severity (LOW|MEDIUM|HIGH|CRITICAL)`, `confidence`, `status (NEW|ACKNOWLEDGED|UNDER_REVIEW|RESOLVED|FALSE_POSITIVE)`, `metadata (JSONB)`, `assigned_to (FK nullable)`, `acknowledged_by (FK nullable)`, `acknowledged_at`, `occurred_at`, `created_at`.
  - *Indexes:* `(organization_id, occurred_at DESC)`, `(camera_id, occurred_at DESC)`, `(organization_id, status, severity)`.
- **`event_snapshots`**: `id`, `event_id (FK)`, `storage_key_raw`, `storage_key_annotated`, `storage_key_enhanced (nullable)`, `width`, `height`, `created_at`.
- **`video_recordings`**: `id`, `organization_id (FK)`, `camera_id (FK)`, `event_id (FK nullable)`, `storage_key`, `duration_sec`, `size_bytes`, `is_original (bool)`, `retention_until`, `created_at`.

### 3.5 Vehicle Intelligence
- **`vehicle_records`**: `id`, `organization_id (FK)`, `plate_number`, `vehicle_type`, `authorization_status (AUTHORIZED|BLOCKED|VISITOR|UNKNOWN)`, `owner_name`, `notes`, `created_at`. *(Unique: `organization_id, plate_number`)*
- **`vehicle_movements`**: `id`, `organization_id (FK)`, `camera_id (FK)`, `vehicle_record_id (FK nullable)`, `plate_number`, `ocr_confidence`, `direction (ENTRY|EXIT|UNKNOWN)`, `tracker_id`, `dwell_seconds (nullable)`, `event_id (FK)`, `occurred_at`.

### 3.6 Rules, Notifications & Audit
- **`notification_rules`**: `id`, `organization_id (FK)`, `name`, `enabled`, `conditions_json (JSONB AST)`, `actions_json (JSONB)`, `created_by`, `created_at`.
- **`notifications`**: `id`, `organization_id (FK)`, `event_id (FK)`, `rule_id (FK nullable)`, `channel (IN_APP|WS|EMAIL|WHATSAPP|SMS|WEBHOOK)`, `recipient`, `status (PENDING|SENT|FAILED|RETRYING)`, `attempts`, `error_message`, `sent_at`.
- **`audit_logs`**: `id`, `organization_id (FK)`, `actor_id (FK nullable)`, `actor_type (USER|API_KEY|SYSTEM|MCP)`, `action`, `resource_type`, `resource_id`, `ip_address`, `metadata (JSONB)`, `created_at`. *(Append-only)*

### 3.7 Developer Platform, Billing & AI Assistant
- **`api_keys`**: `id`, `organization_id (FK)`, `name`, `key_prefix`, `key_hash`, `scopes (JSONB)`, `expires_at`, `last_used_at`, `revoked_at`.
- **`webhooks`**: `id`, `organization_id (FK)`, `url`, `secret_encrypted`, `events (TEXT[])`, `enabled`, `created_at`.
- **`integrations`**: `id`, `organization_id (FK)`, `provider (SLACK|TEAMS|WHATSAPP|ERP|GRAFANA)`, `config_encrypted`, `enabled`, `created_at`.
- **`subscriptions`**: `id`, `organization_id (FK)`, `plan_code`, `status`, `max_cameras`, `max_ai_models_per_cam`, `storage_gb_limit`, `current_period_end`, `external_billing_id`.
- **`usage_records`**: `id`, `organization_id (FK)`, `metric (ACTIVE_CAMERAS|STORAGE_BYTES|AI_FRAMES|LLM_TOKENS)`, `value`, `recorded_at`.
- **`ai_conversations`**: `id`, `organization_id (FK)`, `user_id (FK)`, `title`, `created_at`.
- **`ai_messages`**: `id`, `conversation_id (FK)`, `role (USER|ASSISTANT|TOOL)`, `content`, `tool_calls (JSONB)`, `citations (JSONB)`, `created_at`.
