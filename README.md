# VANTS PC (`VANTS.exe`)

Aplicación nativa de escritorio para **Windows (PC)** de **VANTS GAMES**, construida con **React + TypeScript + Electron** y conectada a la infraestructura oficial en **`https://int.vants.cc`** y **`https://bot.vants.cc`**.

---

## Características principales

### Exclusivas de PC (`VANTS.exe` · Electron)
- **Ventana nativa sin bordes (frameless):** barra superior propia con controles minimizar/maximizar/cerrar e icono oficial de marca VANTS.
- **Lanzador rápido de juegos PC:** abre en 1 clic **VALORANT**, **Counter-Strike 2**, **Fortnite**, **League of Legends**, **Rocket League** y **Steam** mediante protocolos nativos.
- **Detector local de clips:** escanea automáticamente carpetas de **Razer Cortex** y **Videos/Capturas de Windows** para reproducir clips o abrir su carpeta en el Explorador.
- **VANTS Shield (modo usuario):** verificación competitiva pre-torneo en 1 clic — detecta anti-cheats oficiales activos (Riot Vanguard, FACEIT AC, Easy Anti-Cheat, BattlEye), revisa procesos de usuario (`tasklist`, sin drivers NT ni permisos de administrador) y genera un comprobante **SHA-256** (`VANTS-SHIELD-…`) listo para copiar en check-in de torneos o Discord.
- **Auto-actualización:** vía GitHub Releases (`electron-updater` contra `feispla/Vants-Releases`).

### Ecosistema VANTS
- **Directos en vivo:** canales de Twitch y Kick del circuito VANTS (`https://int.vants.cc/directos`).
- **Ranking y equipos FACEIT:** tabla de jugadores VANTS con ELO, nivel FACEIT, XP y sellos (`https://int.vants.cc/jugadores`).
- **Clips de la comunidad:** galería filtrable por juego (`https://int.vants.cc/clips/comunidad`).
- **Planes y Membresías:** catálogo de planes **PASE S4**, **VANTS PRO**, **VANTS CREATOR** y **SOCIO VANTS** con ventana integrada dentro de la app (sin salir de `VANTS.exe`).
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

## Instalación y distribución

- **Repositorio fuente (privado):** `https://github.com/VANTSGAMES/Vants-desktop`
- **Releases públicos e instalador 1-clic:** [`https://github.com/feispla/Vants-Releases`](https://github.com/feispla/Vants-Releases) (instalador NSIS `oneClick` `VANTS-Setup-<version>.exe` + `latest.yml` + `SHA256SUMS.txt` generados por [`.github/workflows/release-desktop.yml`](./.github/workflows/release-desktop.yml))
- **PowerShell (1 línea — Launcher + Clipper):** `irm https://raw.githubusercontent.com/feispla/Vants-Releases/main/install.ps1 | iex`
- **WinGet:** `winget install VANTSGAMES.Banter` (manifiestos enviados a `microsoft/winget-pkgs` vía `VANTSGAMES/winget-pkgs`)
- **Microsoft Store:** app Win32 (`VANTS`), instalación silenciosa `/S`.

---

## Desarrollo local

```bash
npm install
npm run check          # TypeScript check (@banter/core + @banter/web)
npm test               # Suite de pruebas unitarias
npm run build:web      # Compila apps/web/dist para PC
npm run dev:desktop    # Lanza VANTS.exe en modo desarrollo (Electron)
```
