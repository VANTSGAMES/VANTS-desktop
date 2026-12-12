/**
 * VANTS PC (Electron) — Aplicación nativa 100% independiente de la web
 * -----------------------------------------------------------------------------
 * - Ventana frameless con barra superior nativa (minimizar, maximizar, cerrar).
 * - Carga el bundle local (web-dist/index.html) sin depender de cargar vants.cc.
 * - Funciones exclusivas de PC:
 *     1) Detector local de clips (Razer Cortex, Capturas de Windows, VALORANT/CS2/Fortnite).
 *     2) Lanzador rápido de juegos (CS2, VALORANT, Fortnite, LoL, Rocket League, Steam).
 *     3) Abrir clips o revelar su carpeta en el Explorador de Windows.
 *     4) Auto-actualización vía GitHub Releases (electron-updater), solo en el instalador
 *        NSIS: el build de Microsoft Store (AppX/MSIX) se actualiza desde la Store.
 *     5) VANTS Clipper integrado: estado en vivo, clips de Instant Replay, órdenes y
 *        arranque conjunto mediante el puente local (clipperBridge.js).
 */

const { app, BrowserWindow, WebContentsView, ipcMain, shell, Notification, nativeImage, Tray, Menu, session, safeStorage } = require('electron');
const { crearAuthLauncher } = require('./authLauncher');
const { abrirVisorDirecto } = require('./visorDirecto');
const { estadoAntiCheats } = require('./antiCheat');
const puente = require('./clipperBridge');
const { crearVoz } = require('./vozClip');
const nube = require('./nubeClips');
const {
  leerEstadoLauncher,
  guardarEstadoLauncher,
  registrarArranqueExitoso,
  extractDeepLinkFromArgv,
} = require('./launcherCore');
const { execFile } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { detectarBuildTienda, actualizadorPermitido, instaladorExternoPermitido } = require('./storeBuild');

/** true en el paquete de Microsoft Store (AppX/MSIX): nada de auto-actualización ni instaladores externos. */
const ES_BUILD_TIENDA = detectarBuildTienda(process);

let autoUpdater = null;
if (!ES_BUILD_TIENDA) {
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch {
    autoUpdater = null;
  }
}

function actualizadorActivo() {
  return actualizadorPermitido({
    tienda: ES_BUILD_TIENDA,
    empaquetado: app.isPackaged,
    hayActualizador: Boolean(autoUpdater),
  });
}

const {
  OFFICIAL_ANTICHEATS,
  FLAGGED_TOOLS,
  HEARTBEAT_INTERVAL_MS,
  normalizarTorneoId,
  sendSignedAcHeartbeat,
} = require('./shieldHeartbeat');

function loadAcSecret() {
  if (process.env.VANTS_PC_AC_SECRET) return String(process.env.VANTS_PC_AC_SECRET).trim();
  try {
    const cfgPath = path.join(__dirname, '.ac-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg && cfg.acSecret) return String(cfg.acSecret).trim();
    }
  } catch {
    // sin configuración local
  }
  return '';
}

const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.mov', '.ts', '.m4v', '.webm']);

const GAME_URIS = {
  cs2: 'steam://rungameid/730',
  valorant: 'riotclient://launch-product=valorant&launch-patchline=live',
  fortnite: 'com.epicgames.launcher://apps/Fortnite?action=launch&silent=true',
  lol: 'riotclient://launch-product=league_of_legends&launch-patchline=live',
  warzone: 'steam://rungameid/1938090',
  rocketleague: 'com.epicgames.launcher://apps/Sugar?action=launch&silent=true',
  apex: 'steam://rungameid/1172470',
  steam: 'steam://open/main',
};

let mainWindow = null;
let tray = null;
let isQuitting = false;
let pendingDeepLink = extractDeepLinkFromArgv(process.argv);

if (process.platform === 'win32') {
  try {
    app.setAppUserModelId('cc.vants.desktop');
  } catch { /* ignorar */ }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function launcherStatePath() {
  return path.join(app.getPath('userData'), 'launcher-state.json');
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function handleDeepLinkAction(action) {
  if (!action || typeof action !== 'object') return;
  focusMainWindow();
  if (action.kind === 'game' && action.gameId && GAME_URIS[action.gameId]) {
    shell.openExternal(GAME_URIS[action.gameId]).catch(() => {});
    return;
  }
  if (action.kind === 'directo' && action.plataforma && action.canal) {
    abrirVisorDirecto({
      BrowserWindow,
      WebContentsView,
      parent: mainWindow,
      plataforma: action.plataforma,
      canal: action.canal,
      nombre: action.canal,
      icono: path.join(__dirname, 'build', 'icon.png'),
    });
    return;
  }
  if (action.kind === 'clipper' && action.orden === 'guardar_replay') {
    if (puente.resumen(puente.leerEstado()).conectado) {
      try { puente.enviarOrden('guardar_replay'); } catch { /* ignorar */ }
    }
    return;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('vants:deep-link', action);
  }
}

function syncLoginItem(startWithWindows) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return;
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(startWithWindows),
      args: startWithWindows ? ['--hidden'] : [],
    });
  } catch { /* ignorar en dev */ }
}

function refreshTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const st = leerEstadoLauncher(launcherStatePath());
  const clipperConectado = puente.resumen(puente.leerEstado()).conectado;
  const menu = Menu.buildFromTemplate([
    { label: `VANTS PC v${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Abrir VANTS', click: () => focusMainWindow() },
    { label: 'VANTS Shield', click: () => handleDeepLinkAction({ kind: 'tab', tab: 'shield' }) },
    { label: 'Clips PC', click: () => handleDeepLinkAction({ kind: 'tab', tab: 'clips' }) },
    {
      label: clipperConectado ? 'Guardar Instant Replay' : 'Instant Replay (Clipper apagado)',
      enabled: clipperConectado,
      click: () => handleDeepLinkAction({ kind: 'clipper', orden: 'guardar_replay' }),
    },
    { type: 'separator' },
    {
      label: 'Minimizar a la bandeja al cerrar',
      type: 'checkbox',
      checked: Boolean(st.minimizeToTray),
      click: (item) => {
        guardarEstadoLauncher(launcherStatePath(), { minimizeToTray: Boolean(item.checked) });
        refreshTrayMenu();
      },
    },
    {
      label: 'Iniciar con Windows',
      type: 'checkbox',
      checked: Boolean(st.startWithWindows),
      click: (item) => {
        const val = Boolean(item.checked);
        guardarEstadoLauncher(launcherStatePath(), { startWithWindows: val });
        syncLoginItem(val);
        refreshTrayMenu();
      },
    },
    ES_BUILD_TIENDA
      ? { label: 'Actualizaciones: Microsoft Store', enabled: false }
      : {
          label: 'Buscar actualizaciones',
          click: () => {
            focusMainWindow();
            if (actualizadorActivo()) autoUpdater.checkForUpdates().catch(() => {});
          },
        },
    { type: 'separator' },
    {
      label: 'Salir de VANTS',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  if (tray && !tray.isDestroyed()) return tray;
  try {
    const iconPath = path.join(__dirname, 'build', 'icon.png');
    const img = nativeImage.createFromPath(iconPath);
    const trayImg = !img.isEmpty() ? img.resize({ width: 16, height: 16 }) : img;
    tray = new Tray(trayImg);
    tray.setToolTip(`VANTS PC v${app.getVersion()}`);
    tray.on('click', () => focusMainWindow());
    tray.on('double-click', () => focusMainWindow());
    tray.on('right-click', () => refreshTrayMenu());
    refreshTrayMenu();
  } catch {
    tray = null;
  }
  return tray;
}

/** Último estado del actualizador: la ventana lo pide al cargar por si la descarga ya terminó. */
let ultimoEstadoActualizacion = null;

function emitUpdateStatus(payload) {
  // «downloaded» no se pisa con comprobaciones posteriores: el botón «Actualizar» debe seguir visible.
  if (!(ultimoEstadoActualizacion && ultimoEstadoActualizacion.state === 'downloaded' && payload.state !== 'downloaded')) {
    ultimoEstadoActualizacion = payload;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('banter:update-status', {
      currentVersion: app.getVersion(),
      ...payload,
    });
  }
}

function setupAutoUpdater() {
  // En la Store (AppX/MSIX) las actualizaciones llegan desde Microsoft Store.
  if (!actualizadorActivo()) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => emitUpdateStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (info) =>
    emitUpdateStatus({ state: 'available', version: info && info.version }),
  );
  autoUpdater.on('update-not-available', () => emitUpdateStatus({ state: 'up-to-date' }));
  autoUpdater.on('download-progress', (p) =>
    emitUpdateStatus({ state: 'downloading', percent: Math.round(p.percent || 0) }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    emitUpdateStatus({ state: 'downloaded', version: info && info.version }),
  );
  autoUpdater.on('error', (err) =>
    emitUpdateStatus({ state: 'error', message: String((err && err.message) || 'update_error') }),
  );

  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  }, 8000);
  setInterval(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  }, 4 * 60 * 60 * 1000);
}

function getAllowedClipRoots() {
  const roots = [];
  const localApp = process.env.LOCALAPPDATA || '';
  if (localApp) {
    roots.push(path.join(localApp, 'Razer', 'Razer Cortex', 'GameClips'));
  }
  roots.push(path.join(os.homedir(), 'Videos'));
  roots.push(...puente.raicesPermitidas());
  return roots.map((r) => path.resolve(r));
}

function isPathInsideAllowedRoots(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false;
  const resolved = path.resolve(targetPath);
  const roots = getAllowedClipRoots();
  return roots.some((root) => resolved === root || resolved.startsWith(root + path.sep));
}

function scanCortexClipsLocal() {
  const dirs = [];
  const localApp = process.env.LOCALAPPDATA || '';
  if (localApp) {
    const base = path.join(localApp, 'Razer', 'Razer Cortex', 'GameClips');
    if (fs.existsSync(base)) {
      try {
        for (const profile of fs.readdirSync(base, { withFileTypes: true })) {
          if (!profile.isDirectory()) continue;
          const vids = path.join(base, profile.name, 'Videos');
          if (fs.existsSync(vids)) dirs.push(vids);
        }
      } catch {
        // ignorar errores de permisos
      }
      if (!dirs.length) dirs.push(base);
    }
  }
  const videosHome = path.join(os.homedir(), 'Videos');
  for (const sub of ['VALORANT', 'CS2', 'Fortnite', 'Captures', 'Razer Cortex']) {
    const p = path.join(videosHome, sub);
    if (fs.existsSync(p) && !dirs.includes(p)) dirs.push(p);
  }

  const clips = [];
  const walk = (dir, depth = 0) => {
    if (depth > 3 || clips.length >= 40) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (VIDEO_EXTS.has(path.extname(ent.name).toLowerCase())) {
        try {
          const st = fs.statSync(full);
          clips.push({
            name: ent.name,
            game: path.basename(path.dirname(full)),
            path: full,
            sizeMb: Number((st.size / 1048576).toFixed(1)),
            mtimeMs: st.mtimeMs,
          });
        } catch {
          // ignorar
        }
      }
    }
  };
  for (const d of dirs) walk(d, 0);
  // Clips de VANTS Clipper (Instant Replay F8, 9:16 y montajes) dentro de "Mis clips"
  try {
    const estado = puente.leerEstado();
    for (const c of puente.listarClipsClipper(estado, process.env, 60)) {
      if (clips.some((x) => x.path === c.ruta)) continue;
      const tipo = { 'instant-replay': 'Instant Replay', vertical: 'Vertical 9:16', montaje: 'Montaje' }[c.tipo] || 'VANTS Clipper';
      clips.push({ name: c.nombre, game: tipo, path: c.ruta, sizeMb: Number((c.bytes / 1048576).toFixed(1)), mtimeMs: c.fecha, origen: 'clipper' });
    }
    for (const d of puente.carpetasClips(estado)) if (fs.existsSync(d) && !dirs.includes(d)) dirs.push(d);
  } catch {
    // Clipper no instalado todavía
  }
  clips.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return { folders: dirs, clips: clips.slice(0, 60) };
}

function createMainWindow() {
  const startHidden = process.argv.includes('--hidden');
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#08080A',
    title: 'VANTS',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!startHidden && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
    try {
      registrarArranqueExitoso(launcherStatePath(), app.getVersion());
    } catch { /* ignorar */ }
  });

  mainWindow.webContents.once('did-finish-load', () => {
    if (pendingDeepLink && pendingDeepLink.action) {
      const act = pendingDeepLink.action;
      pendingDeepLink = null;
      handleDeepLinkAction(act);
    }
  });

  // Cargar 100% la app local empaquetada (independiente de la web vants.cc)
  const devUrl = process.env.VANTS_DEV_URL || process.env.BANTER_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    const packagedDist = path.resolve(__dirname, 'web-dist/index.html');
    const workspaceDist = path.resolve(__dirname, '../web/dist/index.html');
    mainWindow.loadFile(packagedDist).catch(() => {
      mainWindow.loadFile(workspaceDist).catch(() => {});
    });
  }

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('vants:win-state', { maximized: true });
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('vants:win-state', { maximized: false });
  });

  // Abrir enlaces externos seguros en el navegador del sistema
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray && !tray.isDestroyed() && leerEstadoLauncher(launcherStatePath()).minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── IPC: Controles de ventana ────────────────────────────────────────────────
ipcMain.handle('vants:win-minimize', () => {
  mainWindow?.minimize();
  return { ok: true };
});
ipcMain.handle('vants:win-toggle-maximize', () => {
  if (!mainWindow) return { maximized: false };
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return { maximized: mainWindow.isMaximized() };
});
ipcMain.handle('vants:win-close', () => {
  mainWindow?.close();
  return { ok: true };
});
ipcMain.handle('vants:quit-app', () => {
  isQuitting = true;
  app.quit();
  return { ok: true };
});
ipcMain.handle('vants:launcher-state', (_evt, cambios) => {
  const ruta = launcherStatePath();
  let st;
  if (cambios && typeof cambios === 'object') {
    st = guardarEstadoLauncher(ruta, cambios);
    if (typeof cambios.startWithWindows === 'boolean') syncLoginItem(st.startWithWindows);
    refreshTrayMenu();
  } else {
    st = leerEstadoLauncher(ruta);
  }
  let protocolRegistered = false;
  try {
    protocolRegistered = app.isDefaultProtocolClient('vants');
  } catch { /* ignorar */ }
  return { ...st, protocolRegistered, appId: 'cc.vants.desktop' };
});
ipcMain.handle('vants:win-is-maximized', () => ({
  maximized: Boolean(mainWindow?.isMaximized()),
}));

// ── IPC: Lanzador rápido de juegos y enlaces externos ────────────────────────
ipcMain.handle('vants:launch-game', async (_evt, gameId) => {
  const uri = GAME_URIS[String(gameId || '').toLowerCase()];
  if (!uri) return { ok: false, error: 'juego_no_soportado' };
  try {
    await shell.openExternal(uri);
    return { ok: true, gameId };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || 'no_instalado') };
  }
});

ipcMain.handle('vants:open-external', async (_evt, url) => {
  const safe = String(url || '').trim();
  // https:// o un mailto: con una sola dirección (contacto de los textos legales)
  const esMailto = /^mailto:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(safe);
  if (!/^https:\/\//i.test(safe) && !esMailto) return { ok: false, error: 'url_invalida' };
  try {
    await shell.openExternal(safe);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || 'open_error') };
  }
});

// Inicio de sesión dentro del launcher: Google, Discord y Windows Hello (sin abrir el navegador).
const authLauncher = crearAuthLauncher({
  app,
  BrowserWindow,
  safeStorage,
  getParent: () => mainWindow,
  icono: path.join(__dirname, 'build', 'icon.png'),
});
ipcMain.handle('vants:auth-oauth', (_evt, proveedor) => authLauncher.oauth(String(proveedor || '')));
ipcMain.handle('vants:riot-conectar', (_evt, url) => authLauncher.riotConectar(String(url || '')));
ipcMain.handle('vants:auth-hello-estado', () => authLauncher.helloEstado());
ipcMain.handle('vants:auth-hello-activar', () => authLauncher.helloActivar());
ipcMain.handle('vants:auth-hello-entrar', () => authLauncher.helloEntrar());
ipcMain.handle('vants:auth-hello-quitar', () => authLauncher.helloQuitar());
// Tras entrar con código de correo, la página pasa el refresh token para poder activar Windows Hello.
ipcMain.handle('vants:auth-recordar', (_evt, rt) => { authLauncher.recordar(String(rt || '')); return { ok: true }; });
ipcMain.handle('vants:auth-salir', () => { authLauncher.olvidar(); return { ok: true }; });

// Ventana modal integrada dentro de VANTS.exe para membresías / perfil sin salir de la app
ipcMain.handle('vants:open-inapp-modal', (_evt, url) => {
  const safe = String(url || '').trim();
  // Todo dentro del launcher: vants.cc y sus subdominios oficiales, y el pago seguro de Stripe.
  if (!/^https:\/\/((www|int|fn|ai|clips)\.)?vants\.cc(\/|$)/i.test(safe) && !/^https:\/\/(checkout|billing)\.stripe\.com\//i.test(safe) && !/^https:\/\/(www\.youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)[\w-]{6,20}/i.test(safe)) {
    return { ok: false, error: 'url_no_permitida' };
  }
  const modal = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 760,
    minHeight: 580,
    parent: mainWindow || undefined,
    modal: false,
    autoHideMenuBar: true,
    backgroundColor: '#08080A',
    title: /stripe\.com/i.test(safe) ? 'VANTS · Pago seguro' : 'VANTS GAMES',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  modal.loadURL(safe).catch(() => {});
  return { ok: true };
});

// ── IPC: Directos dentro del launcher (reproductor + chat) ─────────────────────
ipcMain.handle('vants:ver-directo', (_evt, datos) => {
  const d = datos && typeof datos === 'object' ? datos : {};
  return abrirVisorDirecto({
    BrowserWindow, WebContentsView, parent: mainWindow,
    plataforma: d.plataforma, canal: d.canal, nombre: d.nombre,
    icono: path.join(__dirname, 'build', 'icon.png'),
  });
});

// ── IPC: Clips locales (Razer Cortex / Capturas) ─────────────────────────────
ipcMain.handle('banter:scan-cortex-clips', () => scanCortexClipsLocal());

// Miniatura del propio clip (fotograma del vídeo) con el proveedor de miniaturas del sistema.
ipcMain.handle('vants:clip-thumb', async (_evt, filePath) => {
  try {
    const ruta = String(filePath || '');
    if (!isPathInsideAllowedRoots(ruta) || !VIDEO_EXTS.has(path.extname(ruta).toLowerCase()) || !fs.existsSync(ruta)) return { ok: false };
    if (process.platform !== 'win32' && process.platform !== 'darwin') return { ok: false, motivo: 'sin_proveedor' };
    const img = await nativeImage.createThumbnailFromPath(ruta, { width: 480, height: 270 });
    if (!img || img.isEmpty()) return { ok: false };
    return { ok: true, dataUrl: 'data:image/jpeg;base64,' + img.toJPEG(72).toString('base64') };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('vants:open-clip', async (_evt, filePath) => {
  if (!isPathInsideAllowedRoots(filePath) || !fs.existsSync(filePath)) {
    return { ok: false, error: 'ruta_no_permitida' };
  }
  const err = await shell.openPath(filePath);
  return err ? { ok: false, error: err } : { ok: true };
});

ipcMain.handle('vants:reveal-clip', (_evt, filePath) => {
  if (!isPathInsideAllowedRoots(filePath) || !fs.existsSync(filePath)) {
    return { ok: false, error: 'ruta_no_permitida' };
  }
  shell.showItemInFolder(filePath);
  return { ok: true };
});

function listUserProcesses() {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      execFile('tasklist', ['/FO', 'CSV', '/NH'], { timeout: 5000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout) => {
        if (err || !stdout) return resolve([]);
        const names = new Set();
        for (const line of String(stdout).split(/\r?\n/)) {
          const m = line.match(/^"([^"]+)"/);
          if (m && m[1]) names.add(m[1].trim().toLowerCase());
        }
        resolve([...names]);
      });
      return;
    }
    execFile('ps', ['-eo', 'comm='], { timeout: 5000 }, (err, stdout) => {
      if (err || !stdout) return resolve([]);
      const names = new Set(
        String(stdout)
          .split(/\r?\n/)
          .map((l) => l.trim().toLowerCase())
          .filter(Boolean),
      );
      resolve([...names]);
    });
  });
}

async function runVantsShieldCheck() {
  const procs = await listUserProcesses();
  const procSet = new Set(procs);
  // Estado detallado (activo / instalado y detenido / no instalado) por servicio y proceso
  const antiCheats = await estadoAntiCheats(procSet);
  const activeAntiCheats = antiCheats.filter((a) => a.estado === 'activo').map((a) => ({ id: a.id, name: a.name }));
  const flaggedTools = [];
  for (const proc of procs) {
    for (const rule of FLAGGED_TOOLS) {
      if (rule.match.test(proc)) {
        flaggedTools.push({ label: rule.label, process: proc, hardFlag: rule.hardFlag });
        break;
      }
    }
  }
  const checkedAt = new Date().toISOString();
  const status = flaggedTools.length === 0 ? 'clean' : 'flagged';
  const digest = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        status,
        appVersion: app.getVersion(),
        packaged: app.isPackaged,
        activeAntiCheats: activeAntiCheats.map((a) => a.id),
        flaggedCount: flaggedTools.length,
        checkedAt,
      }),
    )
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  return {
    status,
    code: `VANTS-SHIELD-${digest}`,
    checkedAt,
    appVersion: app.getVersion(),
    packaged: app.isPackaged,
    platform: process.platform,
    processCount: procs.length,
    activeAntiCheats,
    antiCheats,
    flaggedTools,
  };
}

let acHeartbeatTimer = null;
let acHeartbeatConfig = null;

function stopAcHeartbeatLoop() {
  if (acHeartbeatTimer) {
    clearInterval(acHeartbeatTimer);
    acHeartbeatTimer = null;
  }
  acHeartbeatConfig = null;
}

async function runAcHeartbeatOnce() {
  if (!acHeartbeatConfig || !acHeartbeatConfig.accessToken) return { ok: false, error: 'sin_sesion' };
  if (!acHeartbeatConfig.torneoId) return { ok: false, error: 'sin_torneo' };
  const report = await runVantsShieldCheck();
  const res = await sendSignedAcHeartbeat({
    accessToken: acHeartbeatConfig.accessToken,
    acSecret: loadAcSecret(),
    shieldReport: report,
    torneoId: acHeartbeatConfig.torneoId || null,
    nick: acHeartbeatConfig.nick || null,
  }).catch((err) => ({ ok: false, error: String((err && err.message) || err) }));

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('vants:shield-heartbeat', { ...res, shieldReport: report });
  }
  return res;
}

// ── IPC: VANTS Shield (verificación local + heartbeat firmado cada 30s solo en check-in de torneo) ──
ipcMain.handle('vants:shield-check', () => runVantsShieldCheck());
ipcMain.handle('vants:shield-start-heartbeat', async (_evt, payload) => {
  const token = String((payload && payload.accessToken) || '').trim();
  const torneoId = normalizarTorneoId(payload && payload.torneoId);
  stopAcHeartbeatLoop();
  if (!token) return { ok: false, error: 'sin_sesion' };
  if (!torneoId) return { ok: false, error: 'sin_torneo' };
  acHeartbeatConfig = {
    accessToken: token,
    torneoId,
    nick: payload && payload.nick ? String(payload.nick) : null,
  };
  const first = await runAcHeartbeatOnce();
  acHeartbeatTimer = setInterval(() => {
    void runAcHeartbeatOnce();
  }, HEARTBEAT_INTERVAL_MS);
  return { ok: true, intervalMs: HEARTBEAT_INTERVAL_MS, initial: first };
});
ipcMain.handle('vants:shield-stop-heartbeat', () => {
  stopAcHeartbeatLoop();
  return { ok: true };
});

// ── IPC: VANTS Clipper integrado dentro del Launcher (Instant Replay F8 · Medal · SoundCloud) ─
let clipperChild = null;

/** Clipper incluido dentro de VANTS PC (resources/clipper). En desarrollo, apps/desktop/clipper. */
function clipperIncluidoPath() {
  const base = app.isPackaged ? path.join(process.resourcesPath, 'clipper') : path.join(__dirname, 'clipper');
  const p = path.join(base, 'VANTS-Clipper.exe');
  try { return fs.existsSync(p) ? p : null; } catch { return null; }
}

function clipperIncluidoVersion() {
  try {
    const base = app.isPackaged ? path.join(process.resourcesPath, 'clipper') : path.join(__dirname, 'clipper');
    return JSON.parse(fs.readFileSync(path.join(base, 'clipper-version.json'), 'utf8')).version || null;
  } catch { return null; }
}

/** Primero el Clipper incluido; si no, una instalación suelta antigua. */
function findClipperExe() {
  const incluido = clipperIncluidoPath();
  if (incluido) return incluido;
  const localApp = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(localApp, 'VANTSGAMES', 'VANTS-Clipper', 'VANTS-Clipper.exe'),
    path.join(os.homedir(), 'AppData', 'Local', 'VANTSGAMES', 'VANTS-Clipper', 'VANTS-Clipper.exe'),
  ];
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch { /* ignorar */ }
  }
  return null;
}

/** Argumentos de arranque; el Clipper incluido no usa su propio actualizador (lo actualiza VANTS PC). */
function argsClipper(mode, exePath) {
  const porModo = {
    'instant-replay': ['--instant-replay'],
    valorant: ['--launch-valorant', '--instant-replay'],
    chequeo: ['--chequeo'],
    open: [],
  };
  const args = porModo[String(mode || 'instant-replay')] || ['--instant-replay'];
  return exePath && exePath === clipperIncluidoPath() ? [...args, '--no-auto-update'] : args;
}

async function checkMedalApiLocal() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch('http://127.0.0.1:12665/api/v1/context/submit', {
      method: 'OPTIONS',
      signal: controller.signal,
    }).catch(() => null);
    clearTimeout(timer);
    return Boolean(res);
  } catch {
    return false;
  }
}

function clipperHijoVivo() {
  return Boolean(clipperChild && !clipperChild.killed && clipperChild.exitCode === null);
}

ipcMain.handle('vants:clipper-status', async () => {
  const exePath = findClipperExe();
  const estadoPuente = puente.resumen(puente.leerEstado());
  // Vivo si lo lanzó el Launcher o si el propio Clipper late en el puente (abierto por su cuenta).
  const running = clipperHijoVivo() || estadoPuente.conectado;
  const medalLocalActive = await checkMedalApiLocal();
  const incluido = Boolean(exePath && exePath === clipperIncluidoPath());
  return { installed: Boolean(exePath), incluido, versionIncluida: incluido ? clipperIncluidoVersion() : null, exePath, running, medalLocalActive, puente: estadoPuente, prefs: puente.leerPrefs(prefsClipperPath()) };
});

function prefsClipperPath() {
  return path.join(app.getPath('userData'), 'clipper-prefs.json');
}

// Órdenes al Clipper en marcha (también si se abrió fuera del Launcher).
ipcMain.handle('vants:clipper-orden', (_evt, orden) => {
  if (!puente.resumen(puente.leerEstado()).conectado) return { ok: false, error: 'clipper_no_conectado' };
  try { return puente.enviarOrden(String(orden || '')); } catch (err) { return { ok: false, error: String((err && err.message) || 'orden_fallida') }; }
});

ipcMain.handle('vants:clipper-clips', () => puente.listarClipsClipper(puente.leerEstado()));
ipcMain.handle('vants:clipper-prefs', (_evt, cambios) => {
  if (!cambios || typeof cambios !== 'object') return puente.leerPrefs(prefsClipperPath());
  const prefs = puente.guardarPrefs(prefsClipperPath(), cambios);
  if (typeof cambios.vozActiva === 'boolean') aplicarVoz(prefs.vozActiva);
  return prefs;
});

// ── Voz «saca clip» (reconocimiento local de Windows) ────────────────────────
const enviarATodas = (canal, datos) => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(canal, datos); };
let voz = null;
function controladorVoz() {
  if (!voz) {
    voz = crearVoz({
      spawn: require('node:child_process').spawn,
      alEstado: (e) => enviarATodas('vants:voz-estado', e),
      alClip: ({ texto, confianza }) => {
        const t0 = Date.now();
        const resumen = puente.resumen(puente.leerEstado());
        if (!resumen.conectado || !resumen.instantReplay.activo) {
          enviarATodas('vants:voz-evento', { tipo: 'clip', ok: false, error: 'clipper_sin_replay', texto });
          return;
        }
        const r = puente.enviarOrden('guardar_replay');
        enviarATodas('vants:voz-evento', { tipo: 'clip', ok: r.ok, texto, confianza, ms: Date.now() - t0 });
      },
    });
  }
  return voz;
}
function aplicarVoz(activa) {
  return activa ? controladorVoz().iniciar() : (voz ? voz.detener() : { activo: false, escuchando: false });
}
ipcMain.handle('vants:voz-estado', () => (voz ? voz.estado() : { activo: false, escuchando: false, cultura: null, error: null }));

// ── VANTS Clipper Cloud (clips.vants.cc) y YouTube ───────────────────────────
// El token de sesión solo vive en memoria del proceso principal (nunca se escribe en disco).
let tokenNube = null;
let registroNube = null;
const registro = () => (registroNube ||= nube.crearRegistro(path.join(app.getPath('userData'), 'nube-clips.json')));
const enCurso = new Set();

ipcMain.handle('vants:nube-sesion', (_evt, token) => {
  tokenNube = typeof token === 'string' && token.length >= 16 && token.length <= 8192 ? token : null;
  return { ok: true, conectado: Boolean(tokenNube) };
});
ipcMain.handle('vants:nube-registro', () => registro().todo());

async function miniaturaJpeg(ruta) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return null;
  try {
    const img = await nativeImage.createThumbnailFromPath(ruta, { width: 640, height: 360 });
    return img.isEmpty() ? null : img.toJPEG(78);
  } catch { return null; }
}

/** Sube un clip (y opcionalmente lo publica en YouTube). Informa del progreso por 'vants:nube-evento'. */
async function procesarClipNube(ruta, o = {}) {
  const prefs = puente.leerPrefs(prefsClipperPath());
  const token = tokenNube;
  if (!token) return { ok: false, error: 'sin_sesion' };
  if (!isPathInsideAllowedRoots(ruta)) return { ok: false, error: 'ruta_no_permitida' };
  const clave = path.resolve(ruta);
  if (enCurso.has(clave)) return { ok: false, error: 'en_curso' };
  enCurso.add(clave);
  const avisar = (fase, extra = {}) => enviarATodas('vants:nube-evento', { ruta: clave, fase, ...extra });
  try {
    let hecho = registro().de(clave);
    if (!hecho || !hecho.id) {
      avisar('subiendo');
      const titulo = o.titulo || nube.tituloAuto(clave);
      const r = await nube.subirClip({ ruta: clave, token, titulo, publico: o.publico ?? prefs.clipsPublicos });
      if (!r.ok) { avisar('error', { error: r.error }); return r; }
      hecho = registro().guardar(clave, { id: r.id, video: r.video, titulo });
      const jpeg = await miniaturaJpeg(clave);
      if (jpeg) await nube.subirMiniatura({ id: r.id, token, jpeg }).catch(() => null);
      avisar('en_nube', { id: r.id, video: r.video });
    }
    const quiereYoutube = o.youtube ?? prefs.youtubeAuto;
    if (quiereYoutube && !hecho.youtube) {
      avisar('youtube');
      const y = await nube.publicarYoutube({ id: hecho.id, token, titulo: o.titulo || hecho.titulo || nube.tituloAuto(clave), privacidad: o.privacidad || prefs.youtubePrivacidad });
      if (!y.ok) { avisar('error', { error: y.error, id: hecho.id }); return { ok: false, error: y.error, id: hecho.id, video: hecho.video }; }
      hecho = registro().guardar(clave, { youtube: y.url });
      avisar('en_youtube', { id: hecho.id, youtube: y.url });
      if (Notification.isSupported()) new Notification({ title: 'Clip publicado en YouTube · VANTS', body: y.url, silent: true }).show();
    }
    return { ok: true, id: hecho.id, video: hecho.video, youtube: hecho.youtube || null };
  } catch (err) {
    const error = String((err && err.message) || 'nube_fallo').slice(0, 80);
    avisar('error', { error });
    return { ok: false, error };
  } finally {
    enCurso.delete(clave);
  }
}

ipcMain.handle('vants:nube-subir', (_evt, o) => {
  if (!o || typeof o !== 'object' || typeof o.ruta !== 'string') return { ok: false, error: 'datos_no_validos' };
  const titulo = typeof o.titulo === 'string' ? o.titulo.slice(0, 100) : undefined;
  const privacidad = ['public', 'unlisted', 'private'].includes(o.privacidad) ? o.privacidad : undefined;
  return procesarClipNube(o.ruta, { titulo, youtube: o.youtube === true ? true : o.youtube === false ? false : undefined, privacidad, publico: typeof o.publico === 'boolean' ? o.publico : undefined });
});

ipcMain.handle('vants:clipper-launch', async (_evt, mode) => {
  const exePath = findClipperExe();
  if (!exePath) {
    return { ok: false, error: 'clipper_not_installed' };
  }
  if (clipperHijoVivo() || puente.resumen(puente.leerEstado()).conectado) {
    return { ok: true, mode: String(mode || 'instant-replay'), yaEnMarcha: true };
  }
  const args = argsClipper(mode, exePath);
  try {
    const { spawn } = require('node:child_process');
    clipperChild = spawn(exePath, args, {
      cwd: path.dirname(exePath),
      detached: true,
      stdio: 'ignore',
      // Sin ventana de consola: el Clipper trabaja en segundo plano (el jugador no ve ventanas negras).
      windowsHide: true,
    });
    clipperChild.unref();
    return { ok: true, mode: String(mode || 'instant-replay'), pid: clipperChild.pid || null };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || 'clipper_launch_failed') };
  }
});

ipcMain.handle('vants:clipper-stop', () => {
  // Primero la orden limpia (cierra FFmpeg y suelta la hotkey); si no responde, se mata el hijo.
  if (puente.resumen(puente.leerEstado()).conectado) {
    try { puente.enviarOrden('detener'); } catch { /* ignorar */ }
  }
  if (clipperHijoVivo()) {
    const hijo = clipperChild;
    setTimeout(() => { try { if (hijo && hijo.exitCode === null) hijo.kill(); } catch { /* ignorar */ } }, 4000);
  }
  clipperChild = null;
  return { ok: true };
});

ipcMain.handle('vants:clipper-install', async () => {
  // VANTS PC ya trae el Clipper: no hay nada que descargar.
  const incluido = clipperIncluidoPath();
  if (incluido) return { ok: true, exePath: incluido, version: clipperIncluidoVersion(), incluido: true };
  // Microsoft Store: prohibido descargar y ejecutar instaladores externos (.exe de GitHub).
  if (!instaladorExternoPermitido({ tienda: ES_BUILD_TIENDA })) {
    return { ok: false, store: true, error: 'store_sin_instalador_externo' };
  }
  try {
    const relRes = await fetch('https://api.github.com/repos/feispla/Vants-Releases/releases?per_page=20', {
      headers: { 'User-Agent': 'VANTS-Launcher', Accept: 'application/vnd.github+json' },
    });
    if (!relRes.ok) return { ok: false, error: `github_http_${relRes.status}` };
    const releases = await relRes.json();
    const clipperRel = Array.isArray(releases)
      ? releases.find((r) => !r.draft && String(r.tag_name || '').startsWith('clipper-v'))
      : null;
    const asset = clipperRel && Array.isArray(clipperRel.assets)
      ? clipperRel.assets.find((a) => /^VANTS-Clipper-Setup-.*\.exe$/i.test(String(a.name || '')))
      : null;
    if (!asset || !asset.browser_download_url) {
      return { ok: false, error: 'clipper_asset_not_found' };
    }

    const dlRes = await fetch(asset.browser_download_url);
    if (!dlRes.ok) return { ok: false, error: `download_http_${dlRes.status}` };
    const buf = Buffer.from(await dlRes.arrayBuffer());
    const tmpExe = path.join(os.tmpdir(), asset.name);
    fs.writeFileSync(tmpExe, buf);

    await new Promise((resolve, reject) => {
      execFile(tmpExe, ['/VERYSILENT', '/NORESTART'], { timeout: 180_000 }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const installedPath = findClipperExe();
    return { ok: Boolean(installedPath), exePath: installedPath, version: clipperRel.tag_name };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || 'clipper_install_failed') };
  }
});

// ── IPC: Versión y auto-actualización ────────────────────────────────────────
ipcMain.handle('banter:app-version', () => ({ version: app.getVersion(), packaged: app.isPackaged, store: ES_BUILD_TIENDA }));
ipcMain.handle('banter:check-updates', async () => {
  if (ES_BUILD_TIENDA) {
    return { supported: false, store: true, currentVersion: app.getVersion() };
  }
  if (!actualizadorActivo()) {
    return { supported: false, currentVersion: app.getVersion() };
  }
  try {
    const res = await autoUpdater.checkForUpdates();
    return { supported: true, currentVersion: app.getVersion(), latestVersion: res?.updateInfo?.version || null };
  } catch (err) {
    return { supported: true, error: String((err && err.message) || 'update_check_failed') };
  }
});
ipcMain.handle('banter:get-update-status', () => ultimoEstadoActualizacion);
ipcMain.handle('banter:install-update', () => {
  if (!actualizadorActivo()) return { ok: false };
  if (!ultimoEstadoActualizacion || ultimoEstadoActualizacion.state !== 'downloaded') {
    return { ok: false, reason: 'not_downloaded' };
  }
  // Cierra de verdad (sin quedarse en la bandeja), instala y vuelve a abrir VANTS PC.
  isQuitting = true;
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return { ok: true };
});

let dejarDeVigilarClipper = null;

function iniciarIntegracionClipper() {
  const prefs = puente.leerPrefs(prefsClipperPath());
  // Eventos del Clipper → interfaz + notificación de Windows al guardar un clip.
  dejarDeVigilarClipper = puente.vigilarEventos((ev) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('vants:clipper-evento', ev);
    // Todo automático: cada clip nuevo del Clipper sube a clips.vants.cc (y a YouTube si está activado).
    if (ev.tipo === 'clip_guardado' && ev.ruta && tokenNube && puente.leerPrefs(prefsClipperPath()).subidaAuto) {
      setTimeout(() => { procesarClipNube(String(ev.ruta)).catch(() => {}); }, 1500);
    }
    if (ev.tipo === 'clip_guardado' && puente.leerPrefs(prefsClipperPath()).notificarClips && Notification.isSupported()) {
      const n = new Notification({ title: 'Clip guardado · VANTS Clipper', body: String(ev.nombre || 'Nuevo clip de Instant Replay'), silent: true });
      n.on('click', () => { if (ev.ruta && isPathInsideAllowedRoots(ev.ruta)) shell.showItemInFolder(ev.ruta); });
      n.show();
    }
  });
  // Arranque conjunto: VANTS PC abre el Clipper si el usuario lo eligió.
  if (prefs.autoIniciar && findClipperExe() && !puente.resumen(puente.leerEstado()).conectado) {
    setTimeout(() => {
      try {
        const { spawn } = require('node:child_process');
        const exePath = findClipperExe();
        clipperChild = spawn(exePath, argsClipper(prefs.modo, exePath), { cwd: path.dirname(exePath), detached: true, stdio: 'ignore', windowsHide: true });
        clipperChild.unref();
      } catch { /* el panel mostrará que no está en marcha */ }
    }, 3000);
  }
}

app.on('second-instance', (_event, argv) => {
  focusMainWindow();
  const dl = extractDeepLinkFromArgv(argv);
  if (dl && dl.action) handleDeepLinkAction(dl.action);
});

app.on('before-quit', () => {
  isQuitting = true;
  if (dejarDeVigilarClipper) dejarDeVigilarClipper();
  if (voz) voz.detener();
  if (puente.leerPrefs(prefsClipperPath()).detenerAlSalir && puente.resumen(puente.leerEstado()).conectado) {
    try { puente.enviarOrden('detener'); } catch { /* ignorar */ }
  }
});

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    if (app.isPackaged) {
      try { app.setAsDefaultProtocolClient('vants'); } catch { /* ignorar */ }
    }
    // Desde file:// el navegador envía «Origin: null» y algunas APIs de vants.cc (p. ej. /api/tournaments)
    // lo rechazan con 403: el launcher se presenta con el origen oficial para que respondan igual que en la web.
    session.defaultSession.webRequest.onBeforeSendHeaders(
      { urls: ['https://vants.cc/int/*', 'https://vants.cc/api/*', 'https://int.vants.cc/*', 'https://fn.vants.cc/*'] },
      (details, callback) => {
        const headers = { ...details.requestHeaders };
        for (const k of Object.keys(headers)) {
          if (k.toLowerCase() === 'origin' && (headers[k] === 'null' || /^file:/i.test(headers[k]))) headers[k] = 'https://vants.cc';
        }
        callback({ requestHeaders: headers });
      },
    );
    // Permite al cliente de escritorio (file:// → Origin: null) consumir las APIs oficiales de VANTS sin desactivar webSecurity.
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: ['https://vants.cc/int/*', 'https://vants.cc/api/*', 'https://int.vants.cc/*'] },
      (details, callback) => {
        const headers = { ...(details.responseHeaders || {}) };
        for (const k of Object.keys(headers)) {
          if (k.toLowerCase() === 'access-control-allow-origin') delete headers[k];
        }
        headers['Access-Control-Allow-Origin'] = ['*'];
        callback({ responseHeaders: headers });
      },
    );
    createTray();
    createMainWindow();
    setupAutoUpdater();
    iniciarIntegracionClipper();
    if (puente.leerPrefs(prefsClipperPath()).vozActiva) setTimeout(() => aplicarVoz(true), 2500);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      } else {
        focusMainWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (tray && !tray.isDestroyed() && !isQuitting && leerEstadoLauncher(launcherStatePath()).minimizeToTray) {
    return;
  }
  stopAcHeartbeatLoop();
  if (process.platform !== 'darwin') app.quit();
});
