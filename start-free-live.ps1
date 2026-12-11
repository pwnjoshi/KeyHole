# ==============================================================================
# Keyhole v2 — $0/Month Live Public Deployment (WSL2 Midnight Devnet + Gateway + Cloudflare Tunnel)
# ==============================================================================
param(
    [int]$Port = 4019
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host ">>> [Keyhole $0 Live] Starting WSL2 Midnight Devnet + Gateway + Cloudflare Tunnel..." -ForegroundColor Cyan

# 1. Start WSL2 Ubuntu-24.04 Midnight Devnet (keepalive prevents WSL idle auto-shutdown)
Start-Process -FilePath "wsl" -ArgumentList "-d", "Ubuntu-24.04", "-u", "root", "--", "sh", "-c", "docker compose -f /mnt/c/Users/joshi/Desktop/keyhole/infra/midnight-devnet/docker-compose.yml up -d && sleep infinity" -WindowStyle Hidden

Write-Host "1/3 Waiting for Midnight Proof Server (:6300) and Indexer (:8088)..." -ForegroundColor Yellow
for ($i = 0; $i -lt 45; $i++) {
    try {
        $null = Invoke-RestMethod "http://127.0.0.1:6300/version" -TimeoutSec 2
        $null = Invoke-RestMethod "http://127.0.0.1:8088/api/v4/graphql" -Method Post -ContentType "application/json" -Body '{"query":"{ block { height } }"}' -TimeoutSec 2
        break
    } catch {}
    Start-Sleep -Seconds 2
}

# 2. Start Keyhole Gateway on specified port
Write-Host "2/3 Starting Keyhole Gateway on http://127.0.0.1:$Port ..." -ForegroundColor Yellow
$env:PORT = "$Port"
$gatewayProc = Start-Process -FilePath "node" -ArgumentList "dist/index.js" -WorkingDirectory (Join-Path $RepoRoot "gateway") -PassThru -NoNewWindow

for ($i = 0; $i -lt 30; $i++) {
    try {
        $h = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
        if ($h.status -eq "healthy") {
            Write-Host "    Gateway healthy (Block #$($h.midnightHealth.blockHeight), Contract $($h.contractAddress))" -ForegroundColor Green
            break
        }
    } catch {}
    Start-Sleep -Seconds 2
}

# 3. Start Cloudflare Quick Tunnel ($0/month HTTPS public URL)
$cfExe = Join-Path $env:USERPROFILE ".local\bin\cloudflared.exe"
if (-not (Test-Path $cfExe)) {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $cfExe) | Out-Null
    curl.exe -fsSL -L "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -o $cfExe
}

Write-Host "3/3 Starting $0/month Cloudflare HTTPS Tunnel (Ctrl+C to stop)..." -ForegroundColor Yellow
try {
    & $cfExe tunnel --no-autoupdate --url "http://127.0.0.1:$Port"
} finally {
    if ($gatewayProc -and -not $gatewayProc.HasExited) {
        Stop-Process -Id $gatewayProc.Id -Force -ErrorAction SilentlyContinue
    }
}
