# Compila el instalador web de VANTS con el csc de .NET Framework 4.x (viene con Windows).
# Uso: powershell -File apps/installer/build.ps1 [-Salida ruta\VANTS-Install.exe]
param([string]$Salida = (Join-Path $PSScriptRoot 'VANTS-Install.exe'))
$ErrorActionPreference = 'Stop'
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
$wpf = Join-Path $fw 'WPF'
$build = Join-Path $PSScriptRoot '..\desktop\build'
& $csc /nologo /target:winexe /optimize+ /utf8output /codepage:65001 "/out:$Salida" `
  "/win32icon:$build\icon.ico" `
  "/resource:$PSScriptRoot\arte.jpg,arte.jpg" "/resource:$PSScriptRoot\logo.png,logo.png" "/resource:$PSScriptRoot\emblema.png,emblema.png" "/resource:$build\icon.png,icono.png" `
  "/r:$wpf\PresentationFramework.dll" "/r:$wpf\PresentationCore.dll" "/r:$wpf\WindowsBase.dll" `
  /r:System.Xaml.dll /r:System.Windows.Forms.dll `
  "$PSScriptRoot\VantsInstalador.cs"
if ($LASTEXITCODE -ne 0) { throw "csc falló ($LASTEXITCODE)" }
Write-Host "Instalador: $Salida ($([math]::Round((Get-Item $Salida).Length/1KB)) KB)"
