# Instalador web de VANTS (`VANTS-Install.exe`)

Ventana estilo launcher (arte, botón **Instalar** y **Opciones avanzadas** para elegir la carpeta).
Al pulsar Instalar pide permisos de administrador (aviso de Windows «Install VANTS»), descarga la
última versión de VANTS PC desde `feispla/Vants-Releases` (`latest.yml`), comprueba su SHA-512 y
ejecuta el instalador NSIS en silencio (`/S /D=<carpeta>`). Al terminar, el botón pasa a **Jugar**.

- Pesa ~370 KB y no cambia entre versiones: siempre instala la última publicada.
- Se compila con el `csc` de .NET Framework 4.x que trae Windows: `powershell -File apps/installer/build.ps1`.
- `release-desktop.yml` lo genera en cada tag `v*` y lo sube a las dos releases junto a `VANTS-Setup-*.exe`.
- Pruebas: `VANTS-Install.exe --captura salida.png` guarda la ventana; `--prueba-descarga salida.png`
  descarga y verifica la última versión sin instalarla.
- Arte: `arte.jpg` (recorte de `social-connect-hero.jpg` de vants.cc).
