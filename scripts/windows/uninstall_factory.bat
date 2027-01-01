@echo off
title CamerIQ AI - 1-Click Clean Uninstaller
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator privileges...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

echo === CamerIQ AI - Clean Uninstaller ===
echo.
set /p "CONFIRM=This will stop CamerIQ services and DELETE C:\Cameriq-AI and C:\mediamtx. Continue? (Y/N): "
if /I not "%CONFIRM%"=="Y" (
    echo Cancelled.
    pause
    exit /b 0
)

set /p "UNINSTALL_PY=Also uninstall Python 3.12 and FFmpeg? (Y/N): "

echo Stopping Scheduled Tasks...
schtasks /end /tn "CamerIQ-AIEngine" >nul 2>&1
schtasks /end /tn "CamerIQ-MediaMTX" >nul 2>&1
schtasks /delete /tn "CamerIQ-AIEngine" /f >nul 2>&1
schtasks /delete /tn "CamerIQ-MediaMTX" /f >nul 2>&1

echo Stopping running processes...
taskkill /F /IM mediamtx.exe /IM ffmpeg.exe /IM uvicorn.exe /IM python.exe >nul 2>&1

echo Removing Firewall rule...
netsh advfirewall firewall delete rule name="CamerIQ AI Edge" >nul 2>&1

if /I "%UNINSTALL_PY%"=="Y" (
    echo Uninstalling Python 3.12 and FFmpeg...
    winget uninstall Python.Python.3.12 --silent --accept-source-agreements >nul 2>&1
    winget uninstall Python.Launcher --silent --accept-source-agreements >nul 2>&1
    winget uninstall Gyan.FFmpeg --silent --accept-source-agreements >nul 2>&1
)

echo Deleting C:\Cameriq-AI and C:\mediamtx...
cd /d "%TEMP%"
start "" /min cmd /c "timeout /t 2 /nobreak >nul & rmdir /s /q C:\Cameriq-AI 2>nul & rmdir /s /q C:\mediamtx 2>nul & echo [OK] Cleanup finished! & pause"
exit /b 0
