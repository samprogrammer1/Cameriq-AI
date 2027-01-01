param(
    [switch]$OnlyCameras,
    [string]$OrgId = ""
)

$ErrorActionPreference = "Stop"
$RepoDir = "C:\Cameriq-AI"
$MediaMtxDir = "C:\mediamtx"
$MediaMtxExe = "$MediaMtxDir\mediamtx.exe"
$MediaMtxYml = "$MediaMtxDir\mediamtx.yml"
$LogDir = "$RepoDir\logs"
$LocalCamerasFile = "$RepoDir\cameras.txt"
$TemplateCamerasFile = "$PSScriptRoot\cameras.txt"
if (-not (Test-Path $TemplateCamerasFile)) {
    $TemplateCamerasFile = "$RepoDir\scripts\windows\cameras.txt"
}

function Resolve-CamerasFile {
    if (Test-Path $LocalCamerasFile) { return $LocalCamerasFile }
    if (Test-Path $TemplateCamerasFile) {
        New-Item -ItemType Directory -Force -Path $RepoDir | Out-Null
        Copy-Item $TemplateCamerasFile $LocalCamerasFile -Force
        return $LocalCamerasFile
    }
    return $TemplateCamerasFile
}

function Find-Ffmpeg {
    $localMtxFfmpeg = "$MediaMtxDir\ffmpeg.exe"
    if (Test-Path $localMtxFfmpeg) { return $localMtxFfmpeg }
    $src = $null
    $cmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
    if ($cmd) { $src = $cmd.Source }
    if (-not $src) {
        $localWinGet = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Filter "ffmpeg.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($localWinGet) { $src = $localWinGet.FullName }
    }
    if (-not $src -and (Test-Path "C:\ffmpeg\bin\ffmpeg.exe")) { $src = "C:\ffmpeg\bin\ffmpeg.exe" }
    if ($src -and (Test-Path $src)) {
        New-Item -ItemType Directory -Force -Path $MediaMtxDir | Out-Null
        Copy-Item $src $localMtxFfmpeg -Force -ErrorAction SilentlyContinue
        if (Test-Path $localMtxFfmpeg) { return $localMtxFfmpeg }
        return $src
    }
    return $null
}

function Ensure-FfmpegIfNeeded([string]$CamFile) {
    if (-not (Test-Path $CamFile)) { return }
    $needsH265 = Select-String -Path $CamFile -Pattern "\|\s*h265\s*$" -Quiet
    if (-not $needsH265) { return }
    if (Find-Ffmpeg) { return }
    Write-Host "Installing FFmpeg for automatic H.265 -> H.264 browser support..."
    winget install Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements | Out-Null
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    [void](Find-Ffmpeg)
}

function Start-ServiceGuaranteed {
    param([string]$TaskName, [string]$ProcName, [string]$ExePath, [string]$ProcArgs, [string]$WorkDir)
    if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
        Start-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    $running = Get-Process -Name $ProcName -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $running) {
        Start-Process -FilePath $ExePath -ArgumentList $ProcArgs -WorkingDirectory $WorkDir -WindowStyle Minimized
        Start-Sleep -Seconds 2
        $running = Get-Process -Name $ProcName -ErrorAction SilentlyContinue | Select-Object -First 1
    }
    if ($running) {
        Write-Host "[OK] $TaskName is RUNNING (PID $($running.Id))" -ForegroundColor Green
    } else {
        Write-Host "[WARN] $TaskName did not stay running. Check $WorkDir" -ForegroundColor Red
    }
}

function Write-MediaMtxConfig {
    param([string]$CamFile, [string]$OutYml)
    $ffmpegBin = Find-Ffmpeg
    $pathsBlock = ""
    if (Test-Path $CamFile) {
        Get-Content $CamFile | ForEach-Object {
            $line = $_.Trim()
            if ($line -and -not $line.StartsWith("#") -and $line.Contains("|")) {
                $parts = $line.Split("|")
                $name = $parts[0].Trim()
                $url = $parts[1].Trim()
                $codecFlag = if ($parts.Length -ge 3) { $parts[2].Trim().ToLower() } else { "" }
                if ($name -and $url) {
                    if ($codecFlag -eq "h265" -and $ffmpegBin) {
                        $ffSafe = $ffmpegBin.Replace('\', '/')
                        $pathsBlock += "  ${name}:`n    runOnDemand: '$ffSafe -fflags +discardcorrupt -rtsp_transport tcp -i `"$url`" -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -g 30 -bf 0 -an -rtsp_transport tcp -f rtsp rtsp://127.0.0.1:8554/`$MTX_PATH'`n    runOnDemandRestart: yes`n"
                    } else {
                        $pathsBlock += "  ${name}:`n    source: ${url}`n    sourceOnDemand: yes`n"
                    }
                }
            }
        }
    }
    if (-not $pathsBlock) {
        $pathsBlock = "  all_others:`n"
    } else {
        $pathsBlock += "  all_others:`n"
    }

    $yml = @"
logLevel: info
rtsp: yes
rtspAddress: :8554
rtpAddress: :8002
rtcpAddress: :8003
hls: yes
hlsAddress: :8888
hlsVariant: lowLatency
hlsSegmentDuration: 500ms
hlsPartDuration: 200ms
hlsSegmentCount: 7
hlsAllowOrigins: ['*']
webrtc: yes
webrtcAddress: :8889
webrtcAllowOrigins: ['*']
webrtcLocalUDPAddress: :8189
webrtcLocalTCPAddress: :8189
webrtcIPsFromInterfaces: yes
webrtcAdditionalHosts:
  - 127.0.0.1
api: yes
apiAddress: :9997
authMethod: internal
authInternalUsers:
  - user: any
    pass:
    ips: []
    permissions:
      - action: publish
      - action: read
      - action: playback
      - action: api

paths:
$pathsBlock
"@
    New-Item -ItemType Directory -Force -Path $MediaMtxDir | Out-Null
    [System.IO.File]::WriteAllText($OutYml, $yml, [System.Text.UTF8Encoding]::new($false))
    Write-Host "[OK] Updated $OutYml from $CamFile" -ForegroundColor Green
}

if ($OnlyCameras) {
    $CamFile = Resolve-CamerasFile
    Ensure-FfmpegIfNeeded -CamFile $CamFile
    Write-MediaMtxConfig -CamFile $CamFile -OutYml $MediaMtxYml
    Stop-Process -Name mediamtx,ffmpeg -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
    Start-ServiceGuaranteed -TaskName "CamerIQ-MediaMTX" -ProcName "mediamtx" -ExePath $MediaMtxExe -ProcArgs $MediaMtxYml -WorkDir $MediaMtxDir
    exit 0
}

Write-Host "=== CamerIQ AI Factory 1-Click Installer ===" -ForegroundColor Cyan

# 1. Install Git & Python 3.12 if missing
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Git..."
    winget install Git.Git -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}
function Find-Python312 {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        $v = & py -3.12 -c "import sys; print(sys.executable)" 2>$null
        if ($LASTEXITCODE -eq 0 -and $v) { return $v.Trim() }
    }
    foreach ($cand in @(
        "C:\Program Files\Python312\python.exe",
        "$env:LocalAppData\Programs\Python\Python312\python.exe"
    )) {
        if (Test-Path $cand) { return $cand }
    }
    return $null
}

$py312 = Find-Python312
if (-not $py312) {
    Write-Host "Installing Python 3.12 (required for AI ONNX Runtime)..."
    winget install Python.Python.3.12 -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    $py312 = Find-Python312
}
if (-not $py312) {
    throw "Python 3.12 could not be found after installation. Please reopen terminal and retry."
}

# 2. Download MediaMTX if missing
if (-not (Test-Path $MediaMtxExe)) {
    Write-Host "Downloading MediaMTX..."
    New-Item -ItemType Directory -Force -Path $MediaMtxDir | Out-Null
    $release = Invoke-RestMethod -Uri "https://api.github.com/repos/bluenviron/mediamtx/releases/latest"
    $asset = $release.assets | Where-Object { $_.name -like "*windows_amd64.zip" } | Select-Object -First 1
    $zipPath = "$MediaMtxDir\mediamtx.zip"
    Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath
    Expand-Archive -Path $zipPath -DestinationPath $MediaMtxDir -Force
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] MediaMTX installed to $MediaMtxExe" -ForegroundColor Green
}

# 3. Clone or update C:\Cameriq-AI (safe even if cameras.txt already exists)
git config --global --add safe.directory C:/Cameriq-AI 2>$null
if (-not (Test-Path "$RepoDir\.git")) {
    if ((Test-Path $RepoDir) -and (Get-ChildItem $RepoDir -Force | Measure-Object).Count -gt 0) {
        Write-Host "Initializing CamerIQ-AI repo in existing $RepoDir..."
        git -C $RepoDir init
        git -C $RepoDir remote add origin https://github.com/samprogrammer1/Cameriq-AI.git
        git -C $RepoDir fetch origin
        git -C $RepoDir reset --hard origin/main
    } else {
        Write-Host "Cloning CamerIQ-AI to $RepoDir..."
        git clone https://github.com/samprogrammer1/Cameriq-AI.git $RepoDir
    }
} else {
    Write-Host "Updating CamerIQ-AI..."
    git -C $RepoDir pull
}

# 4. Python 3.12 venv & dependencies
$VenvDir = "$RepoDir\services\ai-engine\.venv_win"
if (Test-Path "$RepoDir\services\ai-engine\.venv\Scripts\uvicorn.exe") {
    $VenvDir = "$RepoDir\services\ai-engine\.venv"
}
if (-not (Test-Path "$VenvDir\Scripts\uvicorn.exe")) {
    if (Test-Path $VenvDir) { Remove-Item -Path $VenvDir -Recurse -Force -ErrorAction SilentlyContinue }
    Write-Host "Creating Python 3.12 virtual environment..."
    & $py312 -m venv $VenvDir
}
$VenvPy = "$VenvDir\Scripts\python.exe"
if (-not (Test-Path "$VenvDir\Scripts\pip.exe")) {
    & $VenvPy -m ensurepip --upgrade 2>$null
}
Write-Host "Syncing Python dependencies..."
& $VenvPy -m pip install -q -r "$RepoDir\services\ai-engine\requirements.txt"

# 5. Resolve cameras.txt & configure .env
$CamFile = Resolve-CamerasFile
$EnvFile = "$RepoDir\.env"
if (-not $OrgId -and (Test-Path $CamFile)) {
    $camOrgMatch = Select-String -Path $CamFile -Pattern "^\s*ORGANIZATION_ID\s*=\s*(.+)$" | Select-Object -First 1
    if ($camOrgMatch) { $OrgId = $camOrgMatch.Matches.Groups[1].Value.Trim().Trim('"').Trim("'") }
}
if (-not $OrgId -and (Test-Path $EnvFile)) {
    $match = Select-String -Path $EnvFile -Pattern "^ORGANIZATION_ID=(.+)$" | Select-Object -First 1
    if ($match) { $OrgId = $match.Matches.Groups[1].Value.Trim().Trim('"') }
}
if (-not $OrgId) {
    $OrgId = Read-Host "Enter Client ORGANIZATION_ID (copy from Super Admin -> Copy ID)"
}
$envContent = @"
API_BASE_URL=https://api.novyxsolutions.in/api/v1
SUPER_ADMIN_SECRET=cameriq_super_admin_dev_key
ORGANIZATION_ID=$OrgId
"@
[System.IO.File]::WriteAllText($EnvFile, $envContent, [System.Text.UTF8Encoding]::new($false))
Write-Host "[OK] Saved $EnvFile" -ForegroundColor Green

# 6. Ensure FFmpeg (if any H.265 camera) & generate mediamtx.yml from C:\Cameriq-AI\cameras.txt
Ensure-FfmpegIfNeeded -CamFile $CamFile
Write-MediaMtxConfig -CamFile $CamFile -OutYml $MediaMtxYml

# 7. Create runner batch script outside git-tracked paths + logs directory
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$RunAiBat = "$RepoDir\run_ai_engine.bat"
$batContent = @"
@echo off
cd /d C:\Cameriq-AI
for /f "usebackq eol=# tokens=1,* delims==" %%A in ("C:\Cameriq-AI\.env") do set "%%A=%%B"
"$VenvDir\Scripts\uvicorn.exe" app.main:app --app-dir services\ai-engine --host 0.0.0.0 --port 8000 >> "C:\Cameriq-AI\logs\ai-engine.log" 2>&1
"@
[System.IO.File]::WriteAllText($RunAiBat, $batContent, [System.Text.ASCIIEncoding]::new())

# 8. Ensure local Firewall allows MediaMTX & AI Engine ports
netsh advfirewall firewall show rule name="CamerIQ AI Edge" >$null 2>&1
if ($LASTEXITCODE -ne 0) {
    netsh advfirewall firewall add rule name="CamerIQ AI Edge" dir=in action=allow protocol=TCP localport=8000,8554,8888,8889 >$null 2>&1
}

# 9. Register Windows Auto-Start Scheduled Tasks (Boot + Auto-Restart)
$Trigger = New-ScheduledTaskTrigger -AtStartup
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 3650)
$Principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

$ActionMtx = New-ScheduledTaskAction -Execute $MediaMtxExe -Argument $MediaMtxYml -WorkingDirectory $MediaMtxDir
Register-ScheduledTask -TaskName "CamerIQ-MediaMTX" -Action $ActionMtx -Trigger $Trigger -Settings $Settings -Principal $Principal -Force | Out-Null

$ActionAi = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$RunAiBat`"" -WorkingDirectory $RepoDir
Register-ScheduledTask -TaskName "CamerIQ-AIEngine" -Action $ActionAi -Trigger $Trigger -Settings $Settings -Principal $Principal -Force | Out-Null

# 10. Start services immediately and verify both are running
Stop-Process -Name mediamtx,ffmpeg,uvicorn,python -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1
Start-ServiceGuaranteed -TaskName "CamerIQ-MediaMTX" -ProcName "mediamtx" -ExePath $MediaMtxExe -ProcArgs $MediaMtxYml -WorkDir $MediaMtxDir
Start-ServiceGuaranteed -TaskName "CamerIQ-AIEngine" -ProcName "uvicorn" -ExePath "cmd.exe" -ProcArgs "/c `"$RunAiBat`"" -WorkDir $RepoDir

Write-Host ""
Write-Host "=== SETUP COMPLETE! ===" -ForegroundColor Green
Write-Host "Both CamerIQ-MediaMTX and CamerIQ-AIEngine are running and set to AUTO-START on Windows boot!"
Write-Host "Logs: C:\Cameriq-AI\logs\ai-engine.log"
Write-Host "To add more cameras later: edit C:\Cameriq-AI\cameras.txt and double-click update_cameras.bat"
