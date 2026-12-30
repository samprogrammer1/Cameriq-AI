# CamerIQ AI — Factory Windows PC Setup Guide (Step-by-Step)

This guide is designed so anyone can set up CamerIQ AI on a factory Windows PC in 10–15 minutes.

---

## Before You Start
- The factory **Windows 10 / 11 PC** must be connected to the **same Wi-Fi or LAN network** as the CCTV Cameras / NVR.
- The PC must have a working **Internet connection**.
- *No router port-forwarding or static IP is required.*

---

## Step 1: Download & Install 3 Free Programs

### 1. Git for Windows
- Download: [git-scm.com/download/win](https://git-scm.com/download/win)
- Open the installer and click **Next → Next → Install → Finish**.

### 2. Python (3.11 or 3.12 — 64-bit)
- Download: [python.org/downloads/windows](https://www.python.org/downloads/windows/)
- **IMPORTANT:** On the first installer screen, check the box **"Add python.exe to PATH"** at the bottom, then click **Install Now**.

### 3. MediaMTX (Video Stream Receiver)
- Download: [github.com/bluenviron/mediamtx/releases](https://github.com/bluenviron/mediamtx/releases)
- Scroll down and download **`mediamtx_v..._windows_amd64.zip`**.
- Right-click the `.zip` file → **Extract All** → extract into **`C:\mediamtx`**.

---

## Step 2: Download & Configure CamerIQ AI (Copy-Paste)

1. Press the **Windows** key, type **`PowerShell`**, and open it.
2. Copy and paste these commands one by one and press **Enter**:

**1) Download the project:**
```powershell
cd C:\
git clone https://github.com/samprogrammer1/Cameriq-AI.git
```

**2) Save cloud connection settings (`.env`):**
```powershell
@"
API_BASE_URL=https://cameriq-ai-white-meadowlark-2129.fly.dev/api/v1
SUPER_ADMIN_SECRET=cameriq_super_admin_dev_key
MEDIAMTX_RTSP_URL=rtsp://localhost:8554
"@ | Out-File -FilePath C:\Cameriq-AI\.env -Encoding utf8
```

**3) Install AI Engine dependencies (one-time, takes 2–3 minutes):**
```powershell
cd C:\Cameriq-AI\services\ai-engine
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
```

---

## Step 3: Start the Services

Open **2 PowerShell windows** (keep both minimized, do not close them):

### PowerShell Window 1 (Video Service)
```powershell
C:\mediamtx\mediamtx.exe C:\Cameriq-AI\infra\mediamtx\mediamtx.yml
```

### PowerShell Window 2 (AI Engine)
```powershell
cd C:\Cameriq-AI\services\ai-engine
.\.venv\Scripts\uvicorn app.main:app --host 0.0.0.0 --port 8000
```
When you see **`Uvicorn running on http://0.0.0.0:8000`**, the AI Engine is live and connected to the cloud!

---

## Step 4: Auto-Start on PC Reboot (Optional, Recommended for 24×7)

So that services start automatically if the PC restarts or power goes out:

1. Search Windows for **`Task Scheduler`** and open it.
2. Click **Create Basic Task** (right panel):
   - **Name:** `Cameriq-AI-Engine` → **Next**
   - **Trigger:** `When the computer starts` → **Next**
   - **Action:** `Start a program` → **Next**
   - **Program/script:** `C:\Cameriq-AI\services\ai-engine\.venv\Scripts\uvicorn.exe`
   - **Add arguments:** `app.main:app --host 0.0.0.0 --port 8000`
   - **Start in:** `C:\Cameriq-AI\services\ai-engine`
   - Click **Finish**.
3. Repeat **Create Basic Task** for MediaMTX:
   - **Name:** `Cameriq-MediaMTX`
   - **Trigger:** `When the computer starts`
   - **Program/script:** `C:\mediamtx\mediamtx.exe`
   - **Add arguments:** `C:\Cameriq-AI\infra\mediamtx\mediamtx.yml`
   - **Start in:** `C:\mediamtx`

---

## Step 5: Add Factory CCTV Cameras on the Cloud Dashboard

1. Open Chrome or Edge and go to: **`https://camera-ai-project.vercel.app`**
2. Log in with your account.
3. Go to **Cameras → + Add Camera**:
   - **Camera Name:** e.g. `Gate Camera`
   - **Site:** Select your site
   - **RTSP / Stream URL** *(always use Sub-Stream with `H.264` for fast performance)*:
     - **Hikvision:** `rtsp://CAMERA_IP:554/Streaming/Channels/102`
     - **CP Plus / Dahua:** `rtsp://CAMERA_IP:554/cam/realmonitor?channel=1&subtype=1`
   - **Username & Password:** Enter your CCTV/NVR username (usually `admin`) and password. *(If the password contains `@`, write `%40` inside the URL.)*
   - Click **Save Camera**.
4. Click the **Gear (⚙️)** icon on the camera row and enable the AI models you want (**Fire Detection, Smoke Detection, PPE Helmet, YellowGuard, ExtinguisherGuard**).
5. Open **Live Monitoring** and **Events & Alerts** to verify live video, bounding boxes, and alerts.

---

## Quick Troubleshooting
- **`python` is not recognized:** Re-install Python and make sure **"Add python.exe to PATH"** is checked.
- **No live video:** Ensure PowerShell Window 1 (`mediamtx.exe`) is running and the CCTV camera codec is set to **`H.264`**.
- **No AI alerts:** Ensure PowerShell Window 2 (`uvicorn`) is running and the camera's **⚙️ AI Config** models are enabled.
