param(
  [ValidateSet("all", "status", "before", "after", "tls", "config", "logs")]
  [string]$Step = "all"
)

$ErrorActionPreference = "Continue"
$ComposeFile = "nginx-lab/docker-compose.yml"

function Write-Title {
  param([string]$Text)
  Write-Host ""
  Write-Host "=== $Text ===" -ForegroundColor Cyan
}

function Test-Tool {
  param([string]$Name)
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name was not found. Open PowerShell in the project folder and make sure Docker Desktop is running."
  }
}

function Show-ImportantHeaders {
  param([string[]]$Lines)
  $patterns = @(
    '^HTTP/',
    '^Server:',
    '^Strict-Transport-Security:',
    '^Content-Security-Policy:',
    '^X-Frame-Options:',
    '^X-Content-Type-Options:',
    '^Referrer-Policy:',
    '^Permissions-Policy:',
    '^Access-Control-Allow-Origin:',
    '^Cross-Origin-Opener-Policy:'
  )

  foreach ($line in $Lines) {
    foreach ($pattern in $patterns) {
      if ($line -match $pattern) {
        Write-Host $line
        break
      }
    }
  }
}

function Run-Status {
  Write-Title "Docker containers"
  docker compose -f $ComposeFile ps
}

function Run-Before {
  Write-Title "BEFORE: Weak baseline Nginx target"
  Write-Host "Command: curl.exe -I http://localhost:8082" -ForegroundColor DarkGray
  $output = curl.exe -sS -I http://localhost:8082
  Show-ImportantHeaders $output
  Write-Host ""
  Write-Host "What to say: version is exposed, CORS is wildcard, and required security headers are missing." -ForegroundColor Yellow
}

function Run-After {
  Write-Title "AFTER: Hardened Nginx reverse proxy"
  Write-Host "Command: curl.exe -k -I https://localhost:8443" -ForegroundColor DarkGray
  $output = curl.exe -sS -k -I https://localhost:8443
  Show-ImportantHeaders $output
  Write-Host ""
  Write-Host "What to say: version is hidden and the required headers are present." -ForegroundColor Yellow
}

function Run-Tls {
  Write-Title "TLS 1.3 proof"
  Write-Host "Command: curl.exe -k -I --tlsv1.3 --tls-max 1.3 https://localhost:8443" -ForegroundColor DarkGray
  $tls13 = curl.exe -sS -k -I --tlsv1.3 --tls-max 1.3 https://localhost:8443
  Show-ImportantHeaders $tls13

  Write-Host ""
  Write-Host "Command: curl.exe -k -I --tlsv1.2 --tls-max 1.2 https://localhost:8443" -ForegroundColor DarkGray
  $tls12 = cmd /c 'curl.exe -sS -k -I --tlsv1.2 --tls-max 1.2 https://localhost:8443 2>&1'
  if ($LASTEXITCODE -eq 0) {
    Write-Host "FAIL: TLS 1.2 connected. Check ssl_protocols." -ForegroundColor Red
  } else {
    $message = ($tls12 | Where-Object { "$_" -like "curl:*" } | Select-Object -First 1)
    if (-not $message) { $message = "TLS 1.2 connection failed" }
    Write-Host "PASS: TLS 1.2 was rejected ($message)" -ForegroundColor Green
  }
}

function Run-Config {
  Write-Title "Active Nginx config proof"
  Write-Host "Command: docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -T" -ForegroundColor DarkGray
  $config = cmd /c 'docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -T 2>&1'
  $needles = @(
    "server_tokens off;",
    "ssl_protocols TLSv1.3;",
    "add_header Strict-Transport-Security",
    "add_header Content-Security-Policy",
    "add_header X-Frame-Options",
    "proxy_pass http://app:3000;"
  )

  foreach ($needle in $needles) {
    $line = $config | Where-Object { "$_".Contains($needle) } | Select-Object -First 1
    if ($line) {
      Write-Host "$line".Trim()
    } else {
      Write-Host "MISSING: $needle" -ForegroundColor Red
    }
  }
}

function Run-Logs {
  Write-Title "Docker log proof"
  curl.exe -sS -k -I https://localhost:8443 | Out-Null
  curl.exe -sS -I http://localhost:8082 | Out-Null

  Write-Host ""
  Write-Host "Secure target:" -ForegroundColor Yellow
  docker compose -f $ComposeFile logs --tail=6 nginx

  Write-Host ""
  Write-Host "Weak baseline target:" -ForegroundColor Yellow
  docker compose -f $ComposeFile logs --tail=6 vulnerable
}

Set-Location $PSScriptRoot
Test-Tool "docker"
Test-Tool "curl.exe"

if ($Step -eq "status" -or $Step -eq "all") { Run-Status }
if ($Step -eq "before" -or $Step -eq "all") { Run-Before }
if ($Step -eq "after" -or $Step -eq "all") { Run-After }
if ($Step -eq "tls" -or $Step -eq "all") { Run-Tls }
if ($Step -eq "config" -or $Step -eq "all") { Run-Config }
if ($Step -eq "logs" -or $Step -eq "all") { Run-Logs }
