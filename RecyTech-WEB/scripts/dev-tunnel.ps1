# Sobe API + front com túneis HTTPS (cloudflared) para testar o GPS no celular.
# Uso (na raiz do projeto): powershell -ExecutionPolicy Bypass -File RecyTechWeb\RecyTech-WEB\scripts\dev-tunnel.ps1
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..\..").Path
$tmp = Join-Path $env:TEMP 'recytech-tunnel'
New-Item -ItemType Directory -Force $tmp | Out-Null

function Start-Tunnel($port, $name) {
  $log = Join-Path $tmp "$name.log"
  Remove-Item $log -ErrorAction SilentlyContinue
  Start-Process cloudflared -ArgumentList "tunnel --url http://localhost:$port" -RedirectStandardError $log -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $log) {
      $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1
      if ($m) { return $m.Matches[0].Value }
    }
  }
  throw "Não consegui obter a URL do túnel $name"
}

$apiUrl = Start-Tunnel 3000 'api'
$webUrl = Start-Tunnel 5173 'web'
Write-Host "API:  $apiUrl"
Write-Host "SITE: $webUrl  <- abra esta no celular"

# API: aceita o site do túnel e usa cookies compatíveis com dois domínios (HTTPS).
$env:CORS_ORIGIN = $webUrl
$env:COOKIE_SECURE = 'true'
$env:COOKIE_SAMESITE = 'none'
Start-Process powershell -WorkingDirectory "$root\RecyTechAPIBack\api" -ArgumentList '-NoExit','-Command','npm run start:dev'

# Front: aponta para a API pelo túnel (variável de ambiente tem prioridade sobre o .env).
$env:VITE_API_URL = $apiUrl
$env:VITE_DEV_HOST = 'true'
Start-Process powershell -WorkingDirectory "$root\RecyTechWeb\RecyTech-WEB" -ArgumentList '-NoExit','-Command','npm run dev'
Write-Host "Aguarde API e front iniciarem e abra o SITE no celular. Para encerrar, feche as janelas e rode: Stop-Process -Name cloudflared"
