# CamerIQ AI — Factory Windows PC 1-Click Setup & Camera URL Guide

Is guide se aap kisi bhi Factory Windows 10/11 PC par **5 minute** mein MediaMTX + AI Engine auto-install, auto-start, aur CCTV cameras connect kar sakte hain.

---

## 1. Before You Start
- Factory Windows PC aur CCTV NVR / IP Cameras **ek hi Wi-Fi ya LAN network** par hone chahiye.
- PC par **Internet** hona chahiye (VPS `https://api.novyxsolutions.in` se connect karne ke liye).
- **Dashboard Login:** `https://novyxsolutions.in` (ya `https://clientlogin.novyxsolutions.in`).

---

## 2. Camera ki RTSP URL Kaise Banayein?

Har CCTV NVR/Camera ki ek RTSP URL hoti hai. **AI aur fast live video ke liye hamesha Sub-Stream (`H.264`, 720p)** use karein.

### Standard Format
```text
rtsp://USERNAME:PASSWORD@CAMERA_OR_NVR_IP:554/STREAM_PATH
```

### Brand-Wise RTSP URL Examples

| Brand | Sub-Stream (Recommended for AI) | Main-Stream (High Res) |
|---|---|---|
| **CP Plus / Dahua NVR** | `rtsp://admin:PASS@192.168.1.100:554/cam/realmonitor?channel=1&subtype=1` | `.../cam/realmonitor?channel=1&subtype=0` |
| **Hikvision NVR / IP Cam** | `rtsp://admin:PASS@192.168.1.100:554/Streaming/Channels/102` | `.../Streaming/Channels/101` |
| **TP-Link Tapo** | `rtsp://USER:PASS@192.168.1.50:554/stream2` | `.../stream1` |
| **Generic ONVIF** | `rtsp://USER:PASS@192.168.1.60:554/onvif2` | `.../onvif1` |

> **Channel Number Rule:**
> - **CP Plus / Dahua:** `channel=1` (Camera 1), `channel=2` (Camera 2), `channel=3` (Camera 3)... `subtype=1` matlab Sub-stream.
> - **Hikvision:** `102` (Camera 1 Sub), `202` (Camera 2 Sub), `302` (Camera 3 Sub)...

### Password mein Special Character ho to Encode Karein (Zaroori!)
Agar camera password mein `@`, `#`, `$`, ya `&` hai to URL toot jayegi — uski jagah yeh likhein:
- `#` -> `%23` *(Example: `#sunny5701#` -> `%23sunny5701%23`)*
- `@` -> `%40` *(Example: `pass@123` -> `pass%40123`)*
- `$` -> `%24`
- `&` -> `%26`

**Final Example (CP Plus Channel 1):**
```text
rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=1&subtype=1
```

---

## 3. 1-Click Factory PC Setup (`setup_factory.bat`)

1. PowerShell ya CMD mein repo clone karein (ya ZIP extract karein) `C:\Cameriq-AI` par:
   ```powershell
   git clone https://github.com/samprogrammer1/Cameriq-AI.git C:\Cameriq-AI
   ```
2. `C:\Cameriq-AI\scripts\windows\cameras.txt` ko `C:\Cameriq-AI\cameras.txt` par copy karke Notepad mein kholein aur apni **Organization ID** (Super Admin -> `Copy ID` se) + **Cameras** daalein:
   ```txt
   ORGANIZATION_ID=61c35dd7-c545-44ab-85d4-5afeba1ab08e

   factory_gate | rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=1&subtype=1
   main_gate | rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=2&subtype=1
   corner_gate | rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=3&subtype=1
   ```
3. Ab **`C:\Cameriq-AI\scripts\windows\setup_factory.bat`** par **double-click** karein (Admin permission allow karein).

### Yeh Script Automatically Kya Karegi?
- Git aur Python 3.12 install karegi (agar missing hon).
- MediaMTX (`C:\mediamtx\mediamtx.exe`) download karegi.
- Python `.venv_win` bana kar AI dependencies install karegi.
- `C:\Cameriq-AI\.env` aur `C:\mediamtx\mediamtx.yml` auto-generate karegi.
- Windows Firewall par ports `8000, 8554, 8888, 8889` allow karegi.
- **`CamerIQ-MediaMTX`** aur **`CamerIQ-AIEngine`** ko Windows Scheduled Task mein register karegi (PC restart par **auto-start** + crash par **auto-restart**).

---

## 4. Dashboard par Camera Kaise Add Karein?

`cameras.txt` mein jo `path_name` likha hai (jaise `factory_gate`), Dashboard (`https://novyxsolutions.in/dashboard/cameras`) par **+ Add Camera** mein uski **RTSP URL** hamesha yeh hogi:

- `factory_gate` -> `rtsp://127.0.0.1:8554/factory_gate`
- `main_gate` -> `rtsp://127.0.0.1:8554/main_gate`
- `corner_gate` -> `rtsp://127.0.0.1:8554/corner_gate`

*(Username/Password fields khaali chhod dein kyunki MediaMTX local `127.0.0.1:8554` par handle karta hai.)*

Phir camera row par **⚙️ AI Config** icon click karke models ON karein (**Person, Fire, Smoke, PPE Helmet, YellowGuard, ExtinguisherGuard**).

---

## 5. Baad Mein Naya Camera Add Karna Ho To

1. `C:\Cameriq-AI\cameras.txt` mein nayi line add karein (jaise `store_room | rtsp://...`).
2. **`C:\Cameriq-AI\scripts\windows\update_cameras.bat`** par **double-click** karein.
3. Dashboard par `rtsp://127.0.0.1:8554/store_room` add kar dein.

---

## 6. Logs & Quick Troubleshooting

- **AI Engine Logs:** `C:\Cameriq-AI\logs\ai-engine.log`
- **MediaMTX Streams Check:**
  ```powershell
  curl.exe http://127.0.0.1:9997/v3/paths/list
  ```
  - `"ready": true` aur `"hlsSession"` dikhe to video browser mein chal raha hai.
  - `"rtspSession"` dikhe to AI Engine stream padh raha hai.
- **Best Accuracy Tip:** NVR/Camera settings mein Sub-Stream codec **`H.264`** rakhein (`H.265` se frame-drop artifacts aate hain).
