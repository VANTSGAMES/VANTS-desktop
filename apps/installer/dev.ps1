# Modo desarrollo del instalador: compila, abre la ventana y la vuelve a abrir
# cada vez que cambian VantsInstalador.cs o arte.jpg. Ctrl+C para salir.
$ErrorActionPreference = 'Continue'
$dir = $PSScriptRoot
$exe = Join-Path $dir 'VANTS-Install.exe'
$vigilados = @('VantsInstalador.cs', 'arte.jpg') | ForEach-Object { Join-Path $dir $_ }
function Get-Firma { ($vigilados | ForEach-Object { (Get-Item $_).LastWriteTimeUtc.Ticks }) -join '-' }

$proceso = $null
$ultima = ''
Write-Host 'Instalador VANTS en modo desarrollo (Ctrl+C para salir)' -ForegroundColor Red
while ($true) {
  $firma = Get-Firma
  if ($firma -ne $ultima) {
    $ultima = $firma
    Start-Sleep -Milliseconds 400
    if ($proceso -and -not $proceso.HasExited) { Stop-Process -Id $proceso.Id -Force; $proceso.WaitForExit() }
    Write-Host ("[{0:HH:mm:ss}] Compilando..." -f (Get-Date))
    & (Join-Path $dir 'build.ps1')
    if ($?) { $proceso = Start-Process $exe -PassThru; Write-Host "  Abierto (pid $($proceso.Id))" -ForegroundColor Green }
  }
  Start-Sleep -Milliseconds 700
}
