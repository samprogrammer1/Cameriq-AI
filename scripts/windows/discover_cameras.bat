@echo off
title CamerIQ AI - Camera and NVR Stream Scanner
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0discover_cameras.ps1"
pause
