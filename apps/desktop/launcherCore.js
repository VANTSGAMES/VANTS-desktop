/**
 * VANTS PC — Núcleo de estado del launcher y protocolo nativo vants://
 * ---------------------------------------------------------------------
 * Módulo puro (sin dependencia directa de Electron) para pruebas unitarias:
 *  - Estado persistente tipo launcher-state.json (última versión funcional,
 *    preferencias de bandeja del sistema e inicio con Windows).
 *  - Validación estricta de deep-links vants:// (navegación, lanzamiento de
 *    juegos, visor de directos y órdenes seguras al Clipper).
 */

const fs = require('node:fs');
const path = require('node:path');

const TABS_VALIDOS = new Set([
  'inicio',
  'juegos',
  'clips',
  'directos',
  'ranking',
  'perfil',
  'planes',
  'shield',
  'ia',
  'legal',
]);

const JUEGOS_VALIDOS = new Set([
  'cs2',
  'valorant',
  'fortnite',
  'lol',
  'warzone',
  'rocketleague',
  'apex',
  'steam',
]);

const PLATAFORMAS_DIRECTO = new Set(['twitch', 'kick']);

const ESTADO_DEFECTO = Object.freeze({
  schemaVersion: 1,
  currentVersion: null,
  lastKnownGoodVersion: null,
  lastSuccessfulLaunchAt: null,
  launches: 0,
  minimizeToTray: true,
  startWithWindows: false,
});

function normalizarEstado(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    schemaVersion: 1,
    currentVersion: typeof obj.currentVersion === 'string' && obj.currentVersion.trim() ? obj.currentVersion.trim().slice(0, 32) : null,
    lastKnownGoodVersion: typeof obj.lastKnownGoodVersion === 'string' && obj.lastKnownGoodVersion.trim() ? obj.lastKnownGoodVersion.trim().slice(0, 32) : null,
    lastSuccessfulLaunchAt: typeof obj.lastSuccessfulLaunchAt === 'number' && Number.isFinite(obj.lastSuccessfulLaunchAt) ? obj.lastSuccessfulLaunchAt : null,
    launches: typeof obj.launches === 'number' && Number.isFinite(obj.launches) && obj.launches >= 0 ? Math.floor(obj.launches) : 0,
    minimizeToTray: typeof obj.minimizeToTray === 'boolean' ? obj.minimizeToTray : ESTADO_DEFECTO.minimizeToTray,
    startWithWindows: typeof obj.startWithWindows === 'boolean' ? obj.startWithWindows : ESTADO_DEFECTO.startWithWindows,
  };
}

function leerEstadoLauncher(ruta) {
  try {
    if (!ruta || !fs.existsSync(ruta)) return { ...ESTADO_DEFECTO };
    const texto = fs.readFileSync(ruta, 'utf8');
    return normalizarEstado(JSON.parse(texto));
  } catch {
    return { ...ESTADO_DEFECTO };
  }
}

function escribirAtomico(ruta, datos) {
  const dir = path.dirname(ruta);
  fs.mkdirSync(dir, { recursive: true });
  const json = JSON.stringify(datos, null, 2);
  const tmp = `${ruta}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, json, 'utf8');
  try {
    fs.renameSync(tmp, ruta);
  } catch {
    fs.writeFileSync(ruta, json, 'utf8');
    try { fs.unlinkSync(tmp); } catch { /* ignorar */ }
  }
}

function guardarEstadoLauncher(ruta, cambios) {
  const actual = leerEstadoLauncher(ruta);
  const patch = cambios && typeof cambios === 'object' ? cambios : {};
  const siguiente = normalizarEstado({
    ...actual,
    ...(typeof patch.minimizeToTray === 'boolean' ? { minimizeToTray: patch.minimizeToTray } : {}),
    ...(typeof patch.startWithWindows === 'boolean' ? { startWithWindows: patch.startWithWindows } : {}),
    ...(typeof patch.currentVersion === 'string' ? { currentVersion: patch.currentVersion } : {}),
    ...(typeof patch.lastKnownGoodVersion === 'string' ? { lastKnownGoodVersion: patch.lastKnownGoodVersion } : {}),
    ...(typeof patch.lastSuccessfulLaunchAt === 'number' ? { lastSuccessfulLaunchAt: patch.lastSuccessfulLaunchAt } : {}),
    ...(typeof patch.launches === 'number' ? { launches: patch.launches } : {}),
  });
  escribirAtomico(ruta, siguiente);
  return siguiente;
}

function registrarArranqueExitoso(ruta, version, ahoraMs = Date.now()) {
  const actual = leerEstadoLauncher(ruta);
  const ver = typeof version === 'string' && version.trim() ? version.trim().slice(0, 32) : actual.currentVersion;
  return guardarEstadoLauncher(ruta, {
    currentVersion: ver,
    lastKnownGoodVersion: ver || actual.lastKnownGoodVersion,
    lastSuccessfulLaunchAt: Math.floor(ahoraMs / 1000),
    launches: actual.launches + 1,
  });
}

/**
 * Parsea un deep-link vants:// en una acción tipada y estrictamente validada.
 * Ejemplos válidos:
 *   vants://shield
 *   vants://clips
 *   vants://jugar/cs2
 *   vants://directo/twitch/vantsgg
 *   vants://clipper/replay
 */
function parseDeepLink(rawUrl) {
  const texto = String(rawUrl || '').trim();
  if (!texto || texto.length > 256 || !/^vants:\/\//i.test(texto)) return null;
  let u;
  try {
    u = new URL(texto);
  } catch {
    return null;
  }
  if (u.protocol.toLowerCase() !== 'vants:') return null;

  const host = String(u.hostname || '').toLowerCase().trim();
  const segments = String(u.pathname || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (TABS_VALIDOS.has(host)) {
    return { kind: 'tab', tab: host };
  }

  if (host === 'jugar' || host === 'play') {
    const gameId = String(segments[0] || '').toLowerCase();
    if (!JUEGOS_VALIDOS.has(gameId)) return null;
    return { kind: 'game', gameId };
  }

  if (host === 'directo' || host === 'live') {
    const plataforma = String(segments[0] || '').toLowerCase();
    const canal = String(segments[1] || '').trim();
    if (!PLATAFORMAS_DIRECTO.has(plataforma)) return null;
    if (!/^[a-zA-Z0-9_-]{2,40}$/.test(canal)) return null;
    return { kind: 'directo', plataforma, canal };
  }

  if (host === 'clipper') {
    const sub = String(segments[0] || '').toLowerCase();
    if (sub === 'replay' || sub === 'guardar_replay') {
      return { kind: 'clipper', orden: 'guardar_replay' };
    }
    if (sub === 'iniciar' || sub === 'start') {
      return { kind: 'clipper', orden: 'iniciar' };
    }
    return { kind: 'tab', tab: 'clips' };
  }

  return null;
}

function extractDeepLinkFromArgv(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    if (typeof arg === 'string' && /^vants:\/\//i.test(arg.trim())) {
      const parsed = parseDeepLink(arg);
      if (parsed) return { raw: arg.trim(), action: parsed };
    }
  }
  return null;
}

module.exports = {
  TABS_VALIDOS,
  JUEGOS_VALIDOS,
  ESTADO_DEFECTO,
  leerEstadoLauncher,
  guardarEstadoLauncher,
  registrarArranqueExitoso,
  parseDeepLink,
  extractDeepLinkFromArgv,
};
