======================================================================
  CamerIQ AI - Factory Windows PC Easy Setup Guide (Koi Bhi Kar Sakta Hai)
======================================================================

Is folder se aap kisi bhi Factory Windows 10/11 PC par 5 minute me
Camera + AI Engine set up kar sakte hain. Koi coding ki zarurat nahi hai!

----------------------------------------------------------------------
STEP 1: Organization ID aur Cameras Likhein (cameras.txt)
----------------------------------------------------------------------
1. Is folder ki `cameras.txt` file ko copy karke `C:\Cameriq-AI\cameras.txt`
   par rakhein (ya pehle `setup_factory.bat` chalayein, woh khud bana degi).
2. Notepad me `cameras.txt` kholein aur apni ID + Cameras likhein:

   ORGANIZATION_ID=61c35dd7-c545-44ab-85d4-5afeba1ab08e

   factory_gate | rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=1&subtype=1
   main_gate | rtsp://admin:%23sunny5701%23@192.168.31.12:554/cam/realmonitor?channel=2&subtype=1

----------------------------------------------------------------------
CAMERA KI RTSP URL KAISE BANAYEIN?
----------------------------------------------------------------------
Format:  rtsp://USERNAME:PASSWORD@CAMERA_YA_NVR_IP:554/STREAM_PATH

Brand ke hisab se STREAM_PATH:
  * CP Plus / Dahua NVR (Sub-Stream, Fast):
      /cam/realmonitor?channel=1&subtype=1
      (Camera 2 ke liye channel=2, Camera 3 ke liye channel=3)

  * Hikvision NVR / Camera (Sub-Stream, Fast):
      /Streaming/Channels/102
      (Camera 2 ke liye 202, Camera 3 ke liye 302)

  * TP-Link Tapo:
      /stream2

Password me Special Character ho to badlein (ZARURI!):
  #  ->  %23     (Example: #sunny5701# -> %23sunny5701%23)
  @  ->  %40     (Example: pass@123    -> pass%40123)
  $  ->  %24
  &  ->  %26

----------------------------------------------------------------------
STEP 2: 1-Click Install & Auto-Start (setup_factory.bat)
----------------------------------------------------------------------
1. `setup_factory.bat` par DOUBLE-CLICK karein.
2. Windows puche "Allow this app to make changes?" -> YES karein.
3. Agar `cameras.txt` me ORGANIZATION_ID nahi likhi hogi to window puchegi,
   wahan Super Admin -> "Copy ID" se copy karke paste karein aur Enter dabayein.
4. Script khud Git, Python, MediaMTX install karegi aur PC restart hone par
   bhi dono services AUTO-START hongi.

----------------------------------------------------------------------
STEP 3: Website Dashboard par Camera Add Karein
----------------------------------------------------------------------
1. Browser me kholein: https://novyxsolutions.in
2. Cameras -> "+ Add Camera" par jayein:
   - Camera Name: factory_gate
   - RTSP URL:    rtsp://127.0.0.1:8554/factory_gate
   (Jo naam `cameras.txt` me `|` se pehle likha hai, wahi `/` ke baad likhein.
    Username/Password box khali chhodein.)
3. Save karke Camera ke Gear (Settings) icon se AI Models ON karein.

----------------------------------------------------------------------
BAAD MEIN NAYA CAMERA ADD KARNA HO TO:
----------------------------------------------------------------------
1. `C:\Cameriq-AI\cameras.txt` me nayi line add karein.
2. `update_cameras.bat` par DOUBLE-CLICK karein.
3. Dashboard me `rtsp://127.0.0.1:8554/NAYA_NAAM` add kar dein.

----------------------------------------------------------------------
LOGS / CHECK KARNE KE LIYE:
----------------------------------------------------------------------
* AI Engine Log file:  C:\Cameriq-AI\logs\ai-engine.log
* MediaMTX Check:      Browser me kholein http://127.0.0.1:9997/v3/paths/list
======================================================================
