# Instalador oficial público de VANTS PC para Windows (1 línea en PowerShell):
#   irm https://raw.githubusercontent.com/VANTSGAMES/Vants-Releases/main/install.ps1 | iex
$ErrorActionPreference = "Stop"

$repo = "VANTSGAMES/Vants-Releases"
Write-Host "=== Instalando VANTS PC (VANTS GAMES) ===" -ForegroundColor Cyan

$release = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers @{ "User-Agent" = "VANTS-PC-Installer" }
$asset = $release.assets | Where-Object { $_.name -like "VANTS-Setup-*.exe" -or $_.name -eq "VANTS-Install.exe" } | Select-Object -First 1
$shaAsset = $release.assets | Where-Object { $_.name -eq "SHA256SUMS.txt" } | Select-Object -First 1

if (-not $asset) {
  throw "No se encontró VANTS-Setup-*.exe en la última release pública de $repo."
}

$tmpDir = Join-Path $env:TEMP "vants-pc-install"
New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null
$tmpExe = Join-Path $tmpDir $asset.name

Write-Host "Descargando $($asset.name) ($($release.tag_name))..." -ForegroundColor White
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tmpExe

if ($shaAsset) {
  $shaContent = (Invoke-WebRequest -Uri $shaAsset.browser_download_url -UseBasicParsing).Content
  $expectedLine = ($shaContent -split "`r?`n") | Where-Object { $_ -match [regex]::Escape($asset.name) } | Select-Object -First 1
  if ($expectedLine) {
    $expectedHash = ($expectedLine.Trim() -split "\s+")[0].ToUpper()
    $actualHash = (Get-FileHash $tmpExe -Algorithm SHA256).Hash.ToUpper()
    if ($actualHash -ne $expectedHash) {
      throw "Verificación SHA-256 fallida (esperado $expectedHash, obtenido $actualHash). Instalación abortada."
    }
    Write-Host "SHA-256 verificado correctamente." -ForegroundColor DarkGreen
  }
}

Write-Host "Ejecutando instalador silencioso..." -ForegroundColor White
Start-Process -FilePath $tmpExe -ArgumentList "/S" -Wait
Write-Host "Listo. VANTS PC $($release.tag_name) instalado correctamente." -ForegroundColor Green

$appExe = Join-Path $env:LOCALAPPDATA "Programs\VANTS\VANTS.exe"
if (Test-Path $appExe) {
  Write-Host "Abriendo VANTS PC..." -ForegroundColor Cyan
  Start-Process -FilePath $appExe
}
