# VANTS PC (`VANTS.exe`)

<sub>ESTADO: ACTIVO · VERSIÓN ACTUAL: v1.6.0 · MICROSOFT STORE: EN CERTIFICACIÓN</sub>

App de escritorio para **Windows** de **VANTS GAMES**, hecha con **Electron + React + TypeScript**. Conecta con **`vants.cc`**, **`int.vants.cc`**, **`clips.vants.cc`** y **`bot.vants.cc`**, e incluye **VANTS Clipper** y **VANTS Shield**.

> Este repo se llamaba `banter`. El producto se llama **VANTS PC** y el paquete de WinGet es **`VANTSGAMES.VANTS`**.

<!-- ecosistema-vants:inicio -->
## Ecosistema VANTS

Estás en **`VANTSGAMES/VANTS-desktop`** (en rojo en el diagrama). Todos los productos se llaman **VANTS** o **VANTS GAMES**.

```mermaid
flowchart LR
  jug(["Jugadores"])
  subgraph PC["En el PC o el móvil"]
    desktop["VANTS PC · Windows<br/>VANTS-desktop"]
    clipper["VANTS Clipper<br/>VANTS-Clipper"]
    mobile["VANTS Android<br/>VANTSmobile"]
  end
  subgraph NUBE["Cloudflare"]
    web["vants.cc + int.vants.cc<br/>VANTSGames-web"]
    core["ai.vants.cc · gateway<br/>vantscore"]
    bot["Bot Discord · bot.vants.cc<br/>VANTS-Bus"]
    cloud["clips.vants.cc<br/>VANTScloud"]
    faceit["Webhook FACEIT<br/>VANTS-faceit-webhook"]
    bus[("vants-bus<br/>bus de eventos")]
    d1[("D1 vants-db")]
  end
  subgraph APARTE["Proyectos aparte"]
    studio["servicios.vants.cc<br/>VANTSstudio"]
    track["VANTS Track<br/>VANTStrack"]
  end
  releases["Descargas<br/>Vants-Releases"]
  store["Microsoft Store"]
  discord["Discord"]
  fit["FACEIT"]

  jug --> desktop & web & mobile & discord
  clipper -.->|va dentro del instalador| desktop
  desktop -->|tag vX.Y.Z| releases
  clipper -->|tag clipper-vX.Y.Z| releases
  releases -->|descarga y auto-actualización| desktop
  desktop -.->|paquete MSIX| store
  desktop -->|login, Shield, perfiles| web
  desktop & clipper -->|subir clips| cloud
  cloud --> web
  mobile --> web
  web --> d1
  web -->|consola IA| core
  core <--> bus
  bot <--> bus
  bot <--> discord
  fit --> faceit --> bus
  faceit --> d1

  classDef actual fill:#dc2626,stroke:#fff,color:#fff,stroke-width:2px
  class desktop actual
```

| Repositorio | Qué es | Dónde corre | Cómo se publica |
| --- | --- | --- | --- |
| [`VANTSGAMES/VANTSGames-web`](https://github.com/VANTSGAMES/VANTSGames-web) | Web oficial y API: torneos, perfiles, clips, VANTS Control | vants.cc · int.vants.cc (Workers `vants` y `vants-integraciones`) | Push a `main` → despliega vants.cc |
| **[`VANTSGAMES/VANTS-desktop`](https://github.com/VANTSGAMES/VANTS-desktop)** | VANTS PC: app de escritorio para Windows (Electron), incluye VANTS Clipper y VANTS Shield | PC del jugador (`VANTS.exe`) | Tag `vX.Y.Z` → instalador en Vants-Releases · MSIX a mano en Partner Center |
| [`VANTSGAMES/VANTS-Clipper`](https://github.com/VANTSGAMES/VANTS-Clipper) | VANTS Clipper: Instant Replay F8, clips y Shorts (Python) | PC del jugador, dentro de VANTS PC | Tag `vX.Y.Z` → `clipper-vX.Y.Z` en Vants-Releases |
| [`feispla/Vants-Releases`](https://github.com/feispla/Vants-Releases) | Descargas públicas: instaladores, `latest.yml` y checksums | GitHub Releases | Lo rellenan los workflows de VANTS-desktop y VANTS-Clipper |
| [`feispla/vantscore`](https://github.com/feispla/vantscore) | VANTS AI: consola multiagente y AI Gateway | ai.vants.cc · gateway.vants.cc | Push a `main` → despliega ai.vants.cc |
| [`VANTSGAMES/VANTS-Bus`](https://github.com/VANTSGAMES/VANTS-Bus) | Bot de Discord `vantsbot` conectado al bus de eventos | bot.vants.cc | Push a `main` → Cloudflare Workers Builds |
| [`feispla/VANTScloud`](https://github.com/feispla/VANTScloud) | Almacén de clips de VANTS PC y Clipper | clips.vants.cc (`vants-clipper-cloud`) | Push a `main` que toque `src/` → despliega |
| [`VANTSGAMES/VANTS-faceit-webhook`](https://github.com/VANTSGAMES/VANTS-faceit-webhook) | Recibe los webhooks de FACEIT y los pasa al bus | vants.cc/api/webhooks/faceit | Push a `main` → despliega |
| [`feispla/VANTSmobile`](https://github.com/feispla/VANTSmobile) | VANTS Android nativa (Kotlin + Compose) | Móvil Android (`com.vants.app`) | CI de GitHub genera el APK |
| [`feispla/VANTSstudio`](https://github.com/feispla/VANTSstudio) | Web de servicios (creación web, soporte, asistente 24/7) | servicios.vants.cc (`vants-servicios`) | `npm run deploy` a mano |
| [`feispla/VANTStrack`](https://github.com/feispla/VANTStrack) | VANTS Track: prototipo de tracker y perfil del jugador | Local (`node server.js`) | Sin despliegue automático |

**Nombres antiguos.** GitHub redirige los nombres viejos, pero usa siempre el actual:

| Antes | Ahora |
| --- | --- |
| `VANTSGAMES/banter`, «Banter» | `VANTSGAMES/VANTS-desktop` · **VANTS PC** |
| `VANTSGAMES/VANTSbot-cf`, `VANTSGAMES/vants-bus` | `VANTSGAMES/VANTS-Bus` (Worker `vantsbot`) |
| `feispla/App-Android` | `feispla/VANTSmobile` |
| `feispla/Clipper-Releases` | `feispla/VANTScloud` (los instaladores de Clipper están en `feispla/Vants-Releases`) |
| `feispla/VANTS-servicios` | `feispla/VANTSstudio` |
| WinGet `VANTSGAMES.Banter` | WinGet `VANTSGAMES.VANTS` |
<!-- ecosistema-vants:fin -->

---

## Cómo funciona VANTS PC

```mermaid
flowchart TB
  subgraph APP["VANTS.exe (Electron)"]
    ui["Interfaz React<br/>apps/web"]
    pre["preload.js<br/>window.banterDesktop"]
    main["Proceso principal<br/>apps/desktop/main.js"]
    shield["VANTS Shield<br/>shieldHeartbeat.js + antiCheat.js"]
    clip["VANTS Clipper incluido<br/>resources/clipper"]
    upd["Actualizador<br/>electron-updater"]
  end
  ui <-->|IPC| pre <--> main
  main --> shield
  main --> clip
  main --> upd
  ui -->|login, perfiles, torneos| int["int.vants.cc"]
  shield -->|solo con check-in de torneo| int
  clip -->|subir clips| cloud["clips.vants.cc"]
  upd -->|cada 4 h, solo instalador de GitHub| rel["Vants-Releases<br/>latest.yml"]
  store["Microsoft Store"] -.->|la versión de la Store se actualiza ahí| APP
```

- **Legal y privacidad:** en el primer arranque hay que aceptar los Términos, la Política de privacidad y la Licencia (EULA) de vants.cc. La pestaña *Legal y privacidad* muestra los textos y qué lee la app del PC (`apps/web/src/lib/legal.ts`, `apps/web/src/content/`).
- **VANTS Shield:** comprueba en local los anti-cheats activos y las herramientas de trampas. Solo envía datos firmados a `int.vants.cc` cada 30 s durante el **check-in de un torneo**, que el jugador activa en la pestaña VANTS Shield.
- **VANTS Clipper:** va dentro del instalador (`resources/clipper`). Instant Replay F8, clips y Shorts.
- **Actualizaciones:** el instalador de GitHub se actualiza solo desde `feispla/Vants-Releases`. La versión de **Microsoft Store** no se actualiza sola ni instala `.exe` externos (`apps/desktop/storeBuild.js`).

---

## Estructura del repositorio

```text
VANTS-desktop/
├── apps/web/        # Interfaz React + Vite
├── apps/desktop/    # Electron: main.js, preload.js, Shield, Clipper, empaquetado
├── apps/edge/       # Worker auxiliar de Cloudflare (nombre interno banter-edge)
├── packages/core/   # Lógica compartida
├── google-workspace/
└── tests/           # Pruebas (node --test)
```

---

## Publicar una versión

| Canal | Cómo | Estado |
| --- | --- | --- |
| **GitHub Releases** | Tag `vX.Y.Z` → [`release-desktop.yml`](./.github/workflows/release-desktop.yml) compila, calcula los checksums y publica en este repo y en [`feispla/Vants-Releases`](https://github.com/feispla/Vants-Releases) | `v1.6.0` publicado |
| **Web** | `vants.cc` sirve la descarga desde Vants-Releases | Activo |
| **Microsoft Store** | `npm --workspace=@banter/desktop run dist:msix` → `apps/desktop/release/VANTS-Store-X.Y.Z.appx` → subir a mano en Partner Center (producto `9N88GJGSS77F`) | En certificación |
| **WinGet** | Manifiestos `VANTSGAMES.VANTS.*.yaml` en cada release. El paquete aún no está en `microsoft/winget-pkgs`: hay que enviarlo como paquete nuevo | Pendiente |

Un push a `main` **no** publica nada. Solo el tag `vX.Y.Z` genera el instalador.

Pasos:

1. Sube la versión en `apps/desktop/package.json`.
2. `npm install`, `npm run check`, `npm test`, `npm run build:web`.
3. Crea y sube el tag `vX.Y.Z`.
4. Para la Store: genera el `.appx` con `dist:msix` y súbelo en Partner Center.

Desarrollo local:

```bash
npm install          # no uses npm ci
npm run check        # TypeScript
npm test             # pruebas
npm run build:web    # compila apps/web/dist
npm run dev:desktop  # abre VANTS.exe en modo desarrollo
```

---

## Nombres internos heredados (no cambiar sin migración)

Algunos identificadores internos todavía dicen `banter`. No se ven en la app, y varios **no se pueden renombrar sin un plan de migración**:

| Identificador | Por qué se mantiene |
| --- | --- |
| Paquetes npm `@banter/desktop`, `@banter/web`, `@banter/core` | `@banter/desktop` decide la carpeta de instalación (`%LOCALAPPDATA%\Programs\@banterdesktop`). Cambiarlo instalaría la app en otra carpeta y rompería la auto-actualización. |
| `window.banterDesktop` y canales IPC `banter:*` | API interna entre la interfaz y Electron. Se puede renombrar porque la interfaz va dentro del instalador, pero hay que cambiar `preload.js`, `main.js` y `apps/web` a la vez. |
| Worker `banter-edge`, variables `BANTER_*` | Nombres desplegados en Cloudflare. |
| Rutas `bot.vants.cc/banter/*` | Las usan las versiones instaladas de VANTS Clipper (repo VANTS-Bus). |

Para el usuario, todo se llama **VANTS** o **VANTS GAMES**.
