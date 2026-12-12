const { contextBridge, ipcRenderer } = require('electron');

const desktopApi = {
  platform: 'desktop-electron',
  // Controles de ventana nativa sin bordes (frameless)
  minimize: () => ipcRenderer.invoke('vants:win-minimize'),
  toggleMaximize: () => ipcRenderer.invoke('vants:win-toggle-maximize'),
  close: () => ipcRenderer.invoke('vants:win-close'),
  isMaximized: () => ipcRenderer.invoke('vants:win-is-maximized'),
  onWindowState: (listener) => {
    const handler = (_evt, state) => listener(state);
    ipcRenderer.on('vants:win-state', handler);
    return () => ipcRenderer.removeListener('vants:win-state', handler);
  },

  // Lanzador rápido de juegos de PC, ventana integrada y enlaces externos seguros
  launchGame: (gameId) => ipcRenderer.invoke('vants:launch-game', String(gameId || '')),
  openExternal: (url) => ipcRenderer.invoke('vants:open-external', String(url || '')),
  openInAppModal: (url) => ipcRenderer.invoke('vants:open-inapp-modal', String(url || '')),
  // Inicio de sesión dentro del launcher (Google, Discord, Windows Hello)
  authOAuth: (proveedor) => ipcRenderer.invoke('vants:auth-oauth', String(proveedor || '')),
  riotConectar: (url) => ipcRenderer.invoke('vants:riot-conectar', String(url || '')),
  authHelloEstado: () => ipcRenderer.invoke('vants:auth-hello-estado'),
  authHelloActivar: () => ipcRenderer.invoke('vants:auth-hello-activar'),
  authHelloEntrar: () => ipcRenderer.invoke('vants:auth-hello-entrar'),
  authHelloQuitar: () => ipcRenderer.invoke('vants:auth-hello-quitar'),
  authRecordar: (rt) => ipcRenderer.invoke('vants:auth-recordar', String(rt || '')),
  authSalir: () => ipcRenderer.invoke('vants:auth-salir'),
  // Directo de Twitch/Kick dentro del launcher (reproductor + chat)
  verDirecto: (plataforma, canal, nombre) => ipcRenderer.invoke('vants:ver-directo', { plataforma: String(plataforma || ''), canal: String(canal || ''), nombre: String(nombre || '') }),

  // Detector y gestión de clips locales (Razer Cortex / Capturas de Windows)
  scanCortexClips: () => ipcRenderer.invoke('banter:scan-cortex-clips'),
  clipThumb: (filePath) => ipcRenderer.invoke('vants:clip-thumb', String(filePath || '')),
  openClipFile: (filePath) => ipcRenderer.invoke('vants:open-clip', String(filePath || '')),
  revealClipFolder: (filePath) => ipcRenderer.invoke('vants:reveal-clip', String(filePath || '')),

  // VANTS Shield (verificación de integridad competitiva + heartbeat firmado 30s)
  runShieldCheck: () => ipcRenderer.invoke('vants:shield-check'),
  startShieldHeartbeat: (payload) => ipcRenderer.invoke('vants:shield-start-heartbeat', payload || {}),
  stopShieldHeartbeat: () => ipcRenderer.invoke('vants:shield-stop-heartbeat'),
  onShieldHeartbeat: (listener) => {
    const handler = (_evt, state) => listener(state);
    ipcRenderer.on('vants:shield-heartbeat', handler);
    return () => ipcRenderer.removeListener('vants:shield-heartbeat', handler);
  },

  // VANTS Clipper integrado (Instant Replay F8 · Medal · SoundCloud)
  clipperStatus: () => ipcRenderer.invoke('vants:clipper-status'),
  clipperLaunch: (mode) => ipcRenderer.invoke('vants:clipper-launch', String(mode || 'instant-replay')),
  clipperStop: () => ipcRenderer.invoke('vants:clipper-stop'),
  clipperInstall: () => ipcRenderer.invoke('vants:clipper-install'),
  // Puente con el Clipper: órdenes, clips, preferencias y eventos en vivo
  clipperOrden: (orden) => ipcRenderer.invoke('vants:clipper-orden', String(orden || '')),
  clipperClips: () => ipcRenderer.invoke('vants:clipper-clips'),
  clipperPrefs: (cambios) => ipcRenderer.invoke('vants:clipper-prefs', cambios && typeof cambios === 'object' ? cambios : null),
  onClipperEvento: (fn) => {
    const h = (_e, ev) => { try { fn(ev); } catch { /* ignorar */ } };
    ipcRenderer.on('vants:clipper-evento', h);
    return () => ipcRenderer.removeListener('vants:clipper-evento', h);
  },

  // Voz «saca clip» (reconocimiento local de Windows; se activa con clipperPrefs({ vozActiva: true }))
  vozEstado: () => ipcRenderer.invoke('vants:voz-estado'),
  onVozEstado: (fn) => {
    const h = (_e, d) => { try { fn(d); } catch { /* ignorar */ } };
    ipcRenderer.on('vants:voz-estado', h);
    return () => ipcRenderer.removeListener('vants:voz-estado', h);
  },
  onVozEvento: (fn) => {
    const h = (_e, d) => { try { fn(d); } catch { /* ignorar */ } };
    ipcRenderer.on('vants:voz-evento', h);
    return () => ipcRenderer.removeListener('vants:voz-evento', h);
  },

  // VANTS Clipper Cloud (clips.vants.cc) y publicación en YouTube
  nubeSesion: (token) => ipcRenderer.invoke('vants:nube-sesion', typeof token === 'string' ? token : null),
  nubeSubir: (o) => ipcRenderer.invoke('vants:nube-subir', o && typeof o === 'object' ? o : null),
  nubeRegistro: () => ipcRenderer.invoke('vants:nube-registro'),
  onNubeEvento: (fn) => {
    const h = (_e, d) => { try { fn(d); } catch { /* ignorar */ } };
    ipcRenderer.on('vants:nube-evento', h);
    return () => ipcRenderer.removeListener('vants:nube-evento', h);
  },

  // Versión, estado del launcher (bandeja, inicio con Windows, deep-links vants://) y auto-actualización
  getAppVersion: () => ipcRenderer.invoke('banter:app-version'),
  checkForUpdates: () => ipcRenderer.invoke('banter:check-updates'),
  installUpdate: () => ipcRenderer.invoke('banter:install-update'),
  getUpdateStatus: () => ipcRenderer.invoke('banter:get-update-status'),
  launcherState: (cambios) => ipcRenderer.invoke('vants:launcher-state', cambios && typeof cambios === 'object' ? cambios : null),
  quitApp: () => ipcRenderer.invoke('vants:quit-app'),
  onDeepLink: (listener) => {
    const handler = (_evt, action) => { try { listener(action); } catch { /* ignorar */ } };
    ipcRenderer.on('vants:deep-link', handler);
    return () => ipcRenderer.removeListener('vants:deep-link', handler);
  },
  onUpdateStatus: (listener) => {
    const handler = (_evt, payload) => listener(payload);
    ipcRenderer.on('banter:update-status', handler);
    return () => ipcRenderer.removeListener('banter:update-status', handler);
  },
};

contextBridge.exposeInMainWorld('vantsDesktop', desktopApi);
contextBridge.exposeInMainWorld('banterDesktop', desktopApi);
