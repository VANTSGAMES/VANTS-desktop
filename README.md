# VANTS PC (`VANTS.exe`)

<sub>PROJECT STATUS: ACTIVE · RELEASE ACTUAL: v1.4.2 · MICROSOFT STORE: IN REVIEW</sub>

Aplicación nativa de escritorio para **Windows (PC)** de **VANTS GAMES**, construida con **React + TypeScript + Electron** y conectada a la infraestructura oficial en **`https://vants.cc`**, **`https://int.vants.cc`** y **`https://bot.vants.cc`**.

---

## Arquitectura y Pipeline de Distribución

```mermaid
flowchart LR
  Repo["VANTSGAMES/VANTS-desktop\n(Tag vX.Y.Z)"] -->|GitHub Actions\nrelease-desktop.yml| Build["Electron + electron-builder\nNSIS perMachine: true\nrunAfterFinish: false"]
  Build -->|Publica artefactos| Rel["feispla/Vants-Releases\nVANTS-Setup-1.4.2.exe\nlatest.yml + SHA256SUMS.txt"]
  Rel -->|Proxy descarga oficial| Web["vants.cc/clipper\n/int/descargas/vants-pc/1.4.2/"]
  Web --> Store["Microsoft Store (Win32)\nPartner Center · Silencioso /S"]
  Rel --> Winget["WinGet\nVANTSGAMES.VANTSClipper"]
  Rel -->|electron-updater| Users["Jugadores Windows PC\nAuto-actualización"]
```

---

## Características principales

### Exclusivas de PC (`VANTS.exe` · Electron)
- **Ventana nativa sin bordes (frameless):** barra superior propia con controles minimizar/maximizar/cerrar e icono oficial de marca VANTS.
- **Lanzador rápido de juegos PC:** abre en 1 clic **VALORANT**, **Counter-Strike 2**, **Fortnite**, **League of Legends**, **Rocket League** y **Steam** mediante protocolos nativos.
- **Detector local de clips (Clipper integrado):** escanea automáticamente carpetas de **Razer Cortex** y **Videos/Capturas de Windows** para reproducir clips, subirlos a VANTS o abrir su carpeta en el Explorador.
- **VANTS Shield (modo usuario):** verificación competitiva pre-torneo en 1 clic — detecta anti-cheats oficiales activos (Riot Vanguard, FACEIT AC, Easy Anti-Cheat, BattlEye), revisa procesos de usuario (`tasklist`, sin drivers NT ni permisos de administrador) y genera un comprobante **SHA-256** (`VANTS-SHIELD-…`) listo para copiar en check-in de torneos o Discord.
- **Auto-actualización:** vía GitHub Releases (`electron-updater` contra `feispla/Vants-Releases`).

### Ecosistema VANTS
- **Directos en vivo:** canales de Twitch y Kick del circuito VANTS (`https://int.vants.cc/directos`).
- **Ranking y equipos FACEIT:** tabla de jugadores VANTS con ELO, nivel FACEIT, XP y sellos (`https://int.vants.cc/jugadores`).
- **Clips de la comunidad:** galería filtrable por juego (`https://int.vants.cc/clips/comunidad`).
- **Planes y Membresías:** catálogo de planes **PASE S4**, **VANTS PRO**, **VANTS CREATOR** y **SOCIO VANTS** integrados dentro de la app.
- **Modo sin conexión:** caché local automática en `localStorage`.

---

## Estructura del repositorio

```text
Vants-desktop/
├── apps/web/               # Interfaz nativa React + Vite
├── apps/desktop/           # Cliente Electron Windows (VANTS.exe / VANTS-Setup-<ver>.exe + icon.ico)
├── apps/edge/              # Worker edge auxiliar
├── packages/core/          # Lógica compartida y puente con bot.vants.cc
├── google-workspace/       # Integración opcional Google Forms / Sheets
└── tests/                  # Suite de pruebas unitarias
```

---

## Instalación y distribución (Estado actual)

| Canal | Estado | Detalle |
| --- | --- | --- |
| **Web oficial (`/clipper`)** | Activo | Descarga directa de `VANTS PC v1.4.2` + **VANTS Android** unificados en `https://vants.cc/clipper` |
| **GitHub Releases** | Activo (`v1.4.2`) | [`feispla/Vants-Releases`](https://github.com/feispla/Vants-Releases) (`VANTS-Setup-1.4.2.exe`, `latest.yml`, `SHA256SUMS.txt`) |
| **Microsoft Store (Win32)** | En revisión (`In review`) | Paquete Win32 NSIS (`perMachine: true`, `runAfterFinish: false`, silencioso `/S`, validado sin malware y firmado) |
| **WinGet** | PR validado (`#486633`) | `VANTSGAMES.VANTSClipper` `1.3.2` — checks automáticos en verde en `microsoft/winget-pkgs` |
| **PowerShell (1 línea)** | Activo | `irm https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1 | iex` |

---

## Guía para Trabajadores IA (Reglas de Empaquetado Win32)

1. **Requisitos obligatorios de Microsoft Store Win32 (NO romper en `electron-builder`):**
   - Mantener **`perMachine: true`** y **`runAfterFinish: false`** en la configuración NSIS (`apps/desktop/package.json`) para que el instalador silencioso `/S` pase la validación automática de Partner Center sin abrir ventanas bloqueantes.
2. **Proceso de release limpio:**
   - Actualizar versión en `package.json` / `apps/desktop/package.json`.
   - Ejecutar `npm run check && npm test`.
   - Crear y pushear tag `vX.Y.Z` → [`.github/workflows/release-desktop.yml`](./.github/workflows/release-desktop.yml) construye, calcula `SHA256SUMS.txt` y publica en `feispla/Vants-Releases`.
   - Verificar `HEAD https://vants.cc/int/descargas/vants-pc/<ver>/VANTS-Setup-<ver>.exe` → `HTTP 200`.
3. **Desarrollo local:**
   ```bash
   npm install
   npm run check          # TypeScript check (@banter/core + @banter/web)
   npm test               # Suite de pruebas unitarias
   npm run build:web      # Compila apps/web/dist para PC
   npm run dev:desktop    # Lanza VANTS.exe en modo desarrollo (Electron)
   ```
