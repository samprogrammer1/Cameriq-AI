$ErrorActionPreference = "SilentlyContinue"

Write-Host "=== CamerIQ AI - Camera and NVR Stream Scanner ===" -ForegroundColor Cyan
Write-Host ""

$ipInput = Read-Host "Enter Camera / NVR IP(s) (comma-separated, e.g. 172.16.3.53, 172.16.3.217)"
$user = Read-Host "Enter Username (default: admin)"
if (-not $user) { $user = "admin" }
$rawPassInput = Read-Host "Enter Password (enter actual password, e.g. #sunny5701# or BASANT@6589)"

# Handle both raw passwords and accidentally pre-encoded ones
$rawUser = try { [Uri]::UnescapeDataString($user.Trim()) } catch { $user.Trim() }
$rawPass = try { [Uri]::UnescapeDataString($rawPassInput) } catch { $rawPassInput }

function Encode-RtspPart([string]$s) {
    return [Uri]::EscapeDataString($s)
}

function Get-Md5Hex([string]$txt) {
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($txt)
    $hash = $md5.ComputeHash($bytes)
    return ([BitConverter]::ToString($hash) -replace "-", "").ToLower()
}

function Send-RtspDescribe([string]$ip, [int]$port, [string]$path, [string]$user, [string]$pass) {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect($ip, $port, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne(1500, $false)) {
        $client.Close()
        return @{ status = 0; body = "TIMEOUT" }
    }
    $client.EndConnect($iar)
    $client.ReceiveTimeout = 2000
    $client.SendTimeout = 2000
    $stream = $client.GetStream()
    $uri = "rtsp://${ip}:${port}${path}"

    function Read-RtspResponse($s, [int]$maxWaitMs = 1200) {
        $buf = New-Object byte[] 8192
        $sb = New-Object System.Text.StringBuilder
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        while ($sw.ElapsedMilliseconds -lt $maxWaitMs) {
            if ($s.DataAvailable) {
                $n = $s.Read($buf, 0, $buf.Length)
                if ($n -gt 0) {
                    [void]$sb.Append([System.Text.Encoding]::ASCII.GetString($buf, 0, $n))
                    $cur = $sb.ToString()
                    if ($cur -match "RTSP/1\.0 401" -and $cur -match "`r`n`r`n") { break }
                    if ($cur -match "RTSP/1\.0 (4\d\d|5\d\d)" -and $cur -match "`r`n`r`n") { break }
                    if ($cur -match "m=video") { break }
                }
            }
            Start-Sleep -Milliseconds 30
        }
        return $sb.ToString()
    }

    $req1 = "DESCRIBE $uri RTSP/1.0`r`nCSeq: 1`r`nUser-Agent: CamerIQ-Scanner/1.0`r`nAccept: application/sdp`r`n`r`n"
    $buf1 = [System.Text.Encoding]::ASCII.GetBytes($req1)
    $stream.Write($buf1, 0, $buf1.Length)
    $resp = Read-RtspResponse $stream 1200

    if ($resp -match "RTSP/1\.0 401") {
        $authHeader = ""
        if ($resp -match 'Digest\s+([^\r\n]+)') {
            $d = $Matches[1]
            $realm = if ($d -match 'realm="([^"]+)"') { $Matches[1] } else { "" }
            $nonce = if ($d -match 'nonce="([^"]+)"') { $Matches[1] } else { "" }
            $ha1 = Get-Md5Hex "${user}:${realm}:${pass}"
            $ha2 = Get-Md5Hex "DESCRIBE:${uri}"
            $r = Get-Md5Hex "${ha1}:${nonce}:${ha2}"
            $authHeader = "Authorization: Digest username=`"$user`", realm=`"$realm`", nonce=`"$nonce`", uri=`"$uri`", response=`"$r`"`r`n"
        } elseif ($resp -match "Basic") {
            $b64 = [Convert]::ToBase64String([System.Text.Encoding]::ASCII.GetBytes("${user}:${pass}"))
            $authHeader = "Authorization: Basic $b64`r`n"
        }
        if ($authHeader) {
            $req2 = "DESCRIBE $uri RTSP/1.0`r`nCSeq: 2`r`n${authHeader}User-Agent: CamerIQ-Scanner/1.0`r`nAccept: application/sdp`r`n`r`n"
            $buf2 = [System.Text.Encoding]::ASCII.GetBytes($req2)
            $stream.Write($buf2, 0, $buf2.Length)
            $resp = Read-RtspResponse $stream 1500
        }
    }

    $client.Close()
    $code = if ($resp -match "RTSP/1\.0 (\d{3})") { [int]$Matches[1] } else { 0 }
    return @{ status = $code; body = $resp }
}

$encUser = Encode-RtspPart $rawUser
$encPass = Encode-RtspPart $rawPass
$user = $rawUser
$pass = $rawPass
$ips = $ipInput.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ }
$found = @()
$camIndex = 1

foreach ($ip in $ips) {
    Write-Host "`nChecking $ip ..." -ForegroundColor Yellow
    $tcp = New-Object System.Net.Sockets.TcpClient
    $conn = $tcp.BeginConnect($ip, 554, $null, $null)
    if (-not $conn.AsyncWaitHandle.WaitOne(1500, $false)) {
        Write-Host "  [FAIL] Port 554 is not reachable on $ip" -ForegroundColor Red
        $tcp.Close()
        continue
    }
    $tcp.Close()

    # Probe Hikvision 1..64, CP Plus/Dahua 1..64, Tapo stream2
    $hikOk = 0
    $hikMiss = 0
    for ($ch = 1; $ch -le 64; $ch++) {
        $path = "/Streaming/Channels/${ch}02"
        $res = Send-RtspDescribe $ip 554 $path $user $pass
        if ($res.status -eq 200) {
            $hikOk++
            $hikMiss = 0
            $isH265 = ($res.body -match "H265|HEVC")
            $codec = if ($isH265) { "H265 (Auto-transcode to H.264 enabled)" } elseif ($res.body -match "H264") { "H264 (Native)" } else { "Unknown" }
            $url = "rtsp://${encUser}:${encPass}@${ip}:554${path}"
            $name = "cam_$camIndex"
            $camIndex++
            $found += @{ name = $name; url = $url; codec = $codec; isH265 = $isH265 }
            $color = if ($isH265) { "Yellow" } else { "Green" }
            Write-Host "  [OK] $name | $url | Codec: $codec" -ForegroundColor $color
        } elseif ($res.status -eq 401) {
            Write-Host "  [AUTH ERROR] 401 Unauthorized on $ip ($path) - Check password or digest/basic auth" -ForegroundColor Red
            break
        } elseif ($ch -eq 1 -and $res.status -ne 200) {
            break
        } elseif ($ch -eq 2 -and $hikOk -eq 1 -and $res.status -eq 400) {
            break
        } else {
            $hikMiss++
            if ($hikMiss -ge 5) { break }
        }
    }

    if ($hikOk -eq 0) {
        $cpOk = 0
        $cpMiss = 0
        for ($ch = 1; $ch -le 64; $ch++) {
            $path = "/cam/realmonitor?channel=${ch}&subtype=1"
            $res = Send-RtspDescribe $ip 554 $path $user $pass
            if ($res.status -eq 200) {
                $cpOk++
                $cpMiss = 0
                $isH265 = ($res.body -match "H265|HEVC")
                $codec = if ($isH265) { "H265 (Auto-transcode to H.264 enabled)" } elseif ($res.body -match "H264") { "H264 (Native)" } else { "Unknown" }
                $url = "rtsp://${encUser}:${encPass}@${ip}:554${path}"
                $name = "cam_$camIndex"
                $camIndex++
                $found += @{ name = $name; url = $url; codec = $codec; isH265 = $isH265 }
                $color = if ($isH265) { "Yellow" } else { "Green" }
                Write-Host "  [OK] $name | $url | Codec: $codec" -ForegroundColor $color
            } elseif ($res.status -eq 401) {
                Write-Host "  [AUTH ERROR] 401 Unauthorized on $ip ($path)" -ForegroundColor Red
                break
            } elseif ($ch -eq 1 -and $res.status -ne 200) {
                break
            } elseif ($ch -eq 2 -and $cpOk -eq 1 -and $res.status -eq 400) {
                break
            } else {
                $cpMiss++
                if ($cpMiss -ge 5) { break }
            }
        }
    }

    if ($hikOk -eq 0 -and $cpOk -eq 0) {
        $resTapo = Send-RtspDescribe $ip 554 "/stream2" $user $pass
        if ($resTapo.status -eq 200) {
            $isH265 = ($resTapo.body -match "H265|HEVC")
            $codec = if ($isH265) { "H265 (Auto-transcode to H.264 enabled)" } elseif ($resTapo.body -match "H264") { "H264 (Native)" } else { "Unknown" }
            $url = "rtsp://${encUser}:${encPass}@${ip}:554/stream2"
            $name = "cam_$camIndex"
            $camIndex++
            $found += @{ name = $name; url = $url; codec = $codec; isH265 = $isH265 }
            $color = if ($isH265) { "Yellow" } else { "Green" }
            Write-Host "  [OK] $name | $url | Codec: $codec" -ForegroundColor $color
        }
    }
}

Write-Host ""
if ($found.Count -eq 0) {
    Write-Host "No working RTSP streams found." -ForegroundColor Red
    exit 0
}

Write-Host "Found $($found.Count) working camera stream(s)." -ForegroundColor Cyan
$save = Read-Host "Save cameras to C:\Cameriq-AI\cameras.txt? (Y/N)"
if ($save -eq "Y" -or $save -eq "y") {
    $camFile = "C:\Cameriq-AI\cameras.txt"
    New-Item -ItemType Directory -Force -Path "C:\Cameriq-AI" | Out-Null

    $rawLines = if (Test-Path $camFile) { @(Get-Content $camFile) } else { @() }

    # Organization ID prompt (updates in-place without duplicates)
    $currentOrg = ""
    foreach ($ln in $rawLines) {
        if ($ln -match "^\s*ORGANIZATION_ID\s*=\s*(.+)$") {
            $currentOrg = $Matches[1].Trim().Trim('"').Trim("'")
            break
        }
    }
    if ($currentOrg) {
        $newOrg = Read-Host "Current ORGANIZATION_ID: $currentOrg (Press Enter to keep, or paste new ID)"
    } else {
        $newOrg = Read-Host "Enter Client ORGANIZATION_ID (or press Enter to skip)"
    }
    $finalOrg = if ($newOrg.Trim()) { $newOrg.Trim() } else { $currentOrg }

    # Remove any old ORGANIZATION_ID lines so there is never a duplicate
    $bodyLines = @($rawLines | Where-Object { $_ -notmatch "^\s*ORGANIZATION_ID\s*=" })

    $usedNames = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    $usedUrls = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($ln in $bodyLines) {
        $t = $ln.Trim()
        if ($t -and -not $t.StartsWith("#") -and $t.Contains("|")) {
            $parts = $t.Split("|")
            $n = $parts[0].Trim()
            $u = $parts[1].Trim()
            if ($n) { [void]$usedNames.Add($n) }
            if ($u) { [void]$usedUrls.Add($u) }
        }
    }

    $addedCount = 0
    $newCamLines = @()
    foreach ($f in $found) {
        if ($usedUrls.Contains($f.url)) {
            continue
        }
        $candName = $f.name
        $seq = 1
        while ($usedNames.Contains($candName)) {
            $candName = "cam_$seq"
            $seq++
        }
        [void]$usedNames.Add($candName)
        [void]$usedUrls.Add($f.url)
        $lineOut = if ($f.isH265) { "$candName | $($f.url) | h265" } else { "$candName | $($f.url)" }
        $newCamLines += $lineOut
        $addedCount++
    }

    $outLines = @()
    if ($finalOrg) {
        $outLines += "ORGANIZATION_ID=$finalOrg"
        $outLines += ""
    }
    $outLines += @($bodyLines | Where-Object { $_.Trim() -ne "" })
    $outLines += $newCamLines

    [System.IO.File]::WriteAllText($camFile, ($outLines -join "`r`n") + "`r`n", [System.Text.UTF8Encoding]::new($false))
    Write-Host "[OK] Saved to $camFile ($addedCount new camera(s) added, duplicates skipped)." -ForegroundColor Green

    if (Test-Path "$PSScriptRoot\update_cameras.bat") {
        $reload = Read-Host "Reload MediaMTX now? (Y/N)"
        if ($reload -eq "Y" -or $reload -eq "y") {
            Start-Process "$PSScriptRoot\update_cameras.bat" -Verb RunAs
        }
    }
}
