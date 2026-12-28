# CamerIQ AI — Complete Cloud & Factory Edge Deployment Guide

This guide explains how to deploy **CamerIQ AI** at **₹0–₹500/month** without managing a VPS, and how to connect a client's factory CCTV cameras to your cloud dashboard.

---

## Architecture Overview

| Component | Where It Runs | Monthly Cost | Purpose |
|---|---|---|---|
| **Frontend (`apps/web`)** | **Vercel** | ₹0 (Free) | Web dashboard, Live View, Alerts, Admin Panel |
| **Backend (`apps/api`)** | **Fly.io** (`512MB`/`1GB`) | ₹0 (`$5` free credit) | REST API, Auth, RBAC, WebSocket Siren & Live Boxes |
| **Database (PostgreSQL)** | **Supabase** | ₹0 (Free `500 MB`) | Users, Cameras, Zones, Events, Audit Logs |
| **Redis** | **Upstash** | ₹0 (Free) | Queues, Caching, Rate Limiting |
| **AI Engine + MediaMTX** | **Client Factory PC** | ₹0 | Reads local CCTV RTSP streams, runs YOLO/CV, sends alerts |

> **Why Edge AI on Factory PC?**  
> Factory CCTV cameras stay on the local LAN (`192.168.x.x`). Video is processed locally with zero internet bandwidth waste—only lightweight JSON alerts and snapshots are sent over HTTPS to Fly.io.

---

## Step 1: Setup PostgreSQL on Supabase (Free)

1. Go to [supabase.com](https://supabase.com) and create a **New Project** (choose **Mumbai** or **Singapore** region).
2. Go to **Project Settings → Database → Connection String (URI)**.
3. Copy the **Transaction/Session Pooler URI** (or Direct URI) and replace `[YOUR-PASSWORD]` with your database password.
   - Save this as **`DATABASE_URL`**.

---

## Step 2: Setup Redis on Upstash (Free)

1. Go to [upstash.com](https://upstash.com) and click **Create Database** (choose **Mumbai** or **Singapore**).
2. From the database details page, copy:
   - **Endpoint** → `REDIS_HOST` (e.g. `ap-south-1-xxx.upstash.io`)
   - **Port** → `REDIS_PORT` (`6379`)
   - **Password** → `REDIS_PASSWORD`

---

## Step 3: Deploy Backend (`apps/api`) on Fly.io

1. Go to [fly.io](https://fly.io) → Select the **Free** plan (`$5/mo` usage credit).
2. Click **Launch from GitHub** and select **`samprogrammer1/Cameriq-AI`**.
3. Open **Machine** settings and configure:
   - **Region:** `bom` (Mumbai) or `sin` (Singapore)
   - **Internal port:** `4000`
   - **CPU:** `shared-cpu-1x`
   - **Memory:** `512MB` or `1GB` *(recommended to stay within `$5` free credit; `2GB` uses credit faster)*
4. Keep **Database: None** (we are using Supabase).
5. Under **Environment variables**, add:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `API_PORT` | `4000` |
| `DATABASE_URL` | Your Supabase PostgreSQL URL |
| `REDIS_HOST` | Your Upstash Redis host |
| `REDIS_PORT` | `6379` |
| `REDIS_PASSWORD` | Your Upstash Redis password |
| `JWT_ACCESS_SECRET` | Random 32+ character string |
| `JWT_REFRESH_SECRET` | Another random 32+ character string |
| `CAMERA_ENCRYPTION_KEY` | 64 hex characters (`0-9a-f`) |
| `SUPER_ADMIN_SECRET` | Strong secret (save this—needed for Factory AI Engine!) |
| `SUPER_ADMIN_EMAIL` | `superadmin@yourdomain.com` |
| `SUPER_ADMIN_PASSWORD` | Your strong Super Admin password |

6. After deployment, note your Fly.io API URL:  
   `https://<your-fly-app>.fly.dev`
7. Run database migrations once against Supabase:
   ```bash
   DATABASE_URL="<your-supabase-url>" npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
   ```

---

## Step 4: Deploy Frontend (`apps/web`) on Vercel (Free)

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → Import `samprogrammer1/Cameriq-AI`.
2. Set **Root Directory** to **`apps/web`**.
3. Add **Environment Variables**:
   - `NEXT_PUBLIC_API_URL` = `https://<your-fly-app>.fly.dev/api/v1`
   - `NEXT_PUBLIC_WS_URL` = `https://<your-fly-app>.fly.dev`
4. Click **Deploy**. Your dashboard URL will be `https://<your-app>.vercel.app`.

---

## Step 5: Connect Factory / Client PC (AI Engine + MediaMTX)

No port-forwarding or static IP is required on the client's router. The AI Engine connects outbound over HTTPS to your Fly.io server.

### 5.1 Configure AI Engine `.env`
On the Factory PC inside `Cameriq-AI/.env` (or `services/ai-engine/.env`):

```env
API_BASE_URL=https://<your-fly-app>.fly.dev/api/v1
SUPER_ADMIN_SECRET=<exact-same-SUPER_ADMIN_SECRET-as-Fly.io>
MEDIAMTX_RTSP_URL=rtsp://localhost:8554
```

### 5.2 Start MediaMTX & AI Engine
Start MediaMTX (for RTSP/WebRTC/HLS):
```bash
docker compose up -d mediamtx
```

Start AI Engine:
```bash
cd services/ai-engine
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```
*(On Windows PowerShell: `.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000`)*

### 5.3 Enable 24×7 Auto-Start on Reboot
- **Linux (`systemd`)**: Create `/etc/systemd/system/cameriq-ai.service` and run `sudo systemctl enable --now cameriq-ai`.
- **Windows**: Open **Task Scheduler** → Create Task → Trigger: **At startup** → Action: run `.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000` inside `services\ai-engine`.

### 5.4 Remote Live Video Outside Factory (Optional)
- Inside the factory Wi-Fi/LAN, live WebRTC/HLS works automatically.
- To watch live video from outside the factory (home/mobile), run a free **Cloudflare Tunnel** (`cloudflared`) on the Factory PC pointing to MediaMTX (`http://localhost:8888` / `8889`).

---

## Step 6: Connect Factory CCTV / NVR Cameras

1. Log in to your Vercel Dashboard → **Cameras → Add Camera**.
2. Always use the camera's **Sub-Stream** (`640×360` or `720p @ 10–15 FPS`) for fast, low-CPU AI detection:
   - **Hikvision:** `rtsp://admin:PASSWORD@192.168.1.64:554/Streaming/Channels/102`
   - **Dahua / CP Plus:** `rtsp://admin:PASSWORD@192.168.1.108:554/cam/realmonitor?channel=1&subtype=1`
3. Open **AI Models / Camera Config** and enable the modules needed (`Fire Detection`, `Smoke Detection`, `PPE Safety`, `YellowGuard`, `ExtinguisherGuard`, etc.).

---

## Quick Verification Checklist

- [ ] `https://<your-fly-app>.fly.dev/api/v1/health` returns `200 OK`
- [ ] Vercel dashboard loads and login works
- [ ] Factory AI Engine terminal shows no `401/403` auth errors (`SUPER_ADMIN_SECRET` matches Fly.io)
- [ ] Registered cameras appear in **Live Monitoring** and trigger alerts + snapshots in **Events**
