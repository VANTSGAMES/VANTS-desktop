/**
 * Puente VANTS PC ⇄ VANTS Clipper (lado Launcher)
 * -----------------------------------------------------------------------------
 * VANTS Clipper (Python) publica su estado y eventos en una carpeta compartida y
 * lee órdenes de VANTS PC. Sin red ni puertos: solo archivos del usuario.
 *
 *   %LOCALAPPDATA%\VANTSGAMES\puente\
 *     clipper.json   estado (latido cada 5 s)      ← lo escribe el Clipper
 *     eventos.jsonl  clip_guardado, inicio, cierre ← lo escribe el Clipper
 *     ordenes\*.json guardar_replay, detener       ← lo escribe VANTS PC
 *
 * Contrato v1 en VANTS-Clipper/puente_vants.py. Módulo sin dependencias de Electron
 * para poder probarlo con node:test.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const LATIDO_MAX_MS = 20_000;
const ORDENES = new Set(['guardar_replay', 'detener']);
const VIDEO = /\.(mp4|mkv|mov|webm|m4v|ts)$/i;

function carpetaPuente(env = process.env) {
  if (env.VANTS_PUENTE_DIR) return env.VANTS_PUENTE_DIR;
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(local, 'VANTSGAMES', 'puente');
}

function carpetaClipper(env = process.env) {
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(local, 'VANTSGAMES', 'VANTS-Clipper');
}

/** Lee clipper.json. Devuelve null si no existe o está corrupto. */
function leerEstado(dir = carpetaPuente()) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(dir, 'clipper.json'), 'utf8'));
    return d && d.version_puente === 1 ? d : null;
  } catch {
    return null;
  }
}

/** El Clipper está vivo si su estado dice activo y el latido es reciente. */
function clipperVivo(estado, ahoraMs = Date.now()) {
  if (!estado || !estado.activo) return false;
  const latidoMs = Number(estado.latido) * 1000;
  return Number.isFinite(latidoMs) && ahoraMs - latidoMs < LATIDO_MAX_MS;
}

/** Resumen para la interfaz (sin rutas internas del puente). */
function resumen(estado, ahoraMs = Date.now()) {
  const vivo = clipperVivo(estado, ahoraMs);
  return {
    conectado: vivo,
    version: estado ? estado.version || null : null,
    instantReplay: vivo && estado.instant_replay ? { activo: !!estado.instant_replay.activo, hotkey: estado.instant_replay.hotkey || null, duracionSeg: estado.instant_replay.duracion_seg || null } : { activo: false, hotkey: null, duracionSeg: null },
    ultimoClip: estado && estado.ultimo_clip ? { nombre: estado.ultimo_clip.nombre, ruta: estado.ultimo_clip.ruta, fecha: estado.ultimo_clip.fecha } : null,
  };
}

/** Escribe una orden para el Clipper. Solo órdenes de la lista blanca. */
function enviarOrden(orden, dir = carpetaPuente(), ahoraMs = Date.now()) {
  if (!ORDENES.has(orden)) return { ok: false, error: 'orden_no_valida' };
  const destino = path.join(dir, 'ordenes');
  fs.mkdirSync(destino, { recursive: true });
  const nombre = `${ahoraMs}-${Math.random().toString(36).slice(2, 8)}.json`;
  const tmp = path.join(destino, nombre + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify({ orden, fecha: ahoraMs / 1000, origen: 'vants-pc' }));
  fs.renameSync(tmp, path.join(destino, nombre));
  return { ok: true, orden };
}

/** Eventos nuevos desde `desde` (segundos epoch, exclusivo). */
function leerEventos(desde = 0, dir = carpetaPuente()) {
  let texto = '';
  try {
    texto = fs.readFileSync(path.join(dir, 'eventos.jsonl'), 'utf8');
  } catch {
    return [];
  }
  const out = [];
  for (const linea of texto.split(/\r?\n/)) {
    if (!linea.trim()) continue;
    try {
      const ev = JSON.parse(linea);
      if (Number(ev.fecha) > desde) out.push(ev);
    } catch { /* línea a medias: se ignora */ }
  }
  return out;
}

/**
 * Carpetas de clips del Clipper que el detector de VANTS PC debe incluir
 * (Instant Replay, verticales 9:16 y montajes). Si el Clipper aún no publicó
 * su estado, se usan las rutas por defecto de la instalación.
 */
function carpetasClips(estado, env = process.env) {
  const base = carpetaClipper(env);
  const porDefecto = ['clips_instant_replay', 'clips_verticales', 'clips_editados'].map((c) => path.join(base, c));
  const publicadas = estado && estado.carpetas ? Object.values(estado.carpetas).filter((x) => typeof x === 'string') : [];
  const todas = [...new Set([...publicadas, ...porDefecto].map((p) => path.resolve(p)))];
  return todas;
}

/** Carpetas que VANTS PC puede abrir o revelar: solo dentro de la instalación del Clipper. */
function raicesPermitidas(env = process.env) {
  return [path.resolve(carpetaClipper(env))];
}

/** Clips del Clipper con metadatos, del más reciente al más antiguo. */
function listarClipsClipper(estado, env = process.env, limite = 40) {
  const clips = [];
  const raiz = path.resolve(carpetaClipper(env));
  for (const dir of carpetasClips(estado, env)) {
    let entradas = [];
    try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    const tipo = /instant_replay/.test(dir) ? 'instant-replay' : /verticales/.test(dir) ? 'vertical' : /editados/.test(dir) ? 'montaje' : 'clipper';
    for (const e of entradas) {
      // Los ".tmp_*" son vídeos que FFmpeg aún está escribiendo: no se listan (no se podrían ver).
      if (!e.isFile() || !VIDEO.test(e.name) || e.name.startsWith('.')) continue;
      const ruta = path.join(dir, e.name);
      if (!path.resolve(ruta).startsWith(raiz + path.sep)) continue;
      try {
        const st = fs.statSync(ruta);
        if (st.size === 0) continue;
        clips.push({ nombre: e.name, ruta, bytes: st.size, fecha: st.mtimeMs, tipo, origen: 'clipper' });
      } catch { /* borrado mientras se leía */ }
    }
  }
  return clips.sort((a, b) => b.fecha - a.fecha).slice(0, limite);
}

/**
 * Vigila eventos.jsonl y llama a `alEvento` con cada evento nuevo.
 * Usa fs.watch con sondeo de respaldo (fs.watch no es fiable en todas las unidades).
 */
function vigilarEventos(alEvento, { dir = carpetaPuente(), intervaloMs = 2000, desde = Date.now() / 1000 } = {}) {
  let ultimo = desde;
  let watcher = null;
  const revisar = () => {
    for (const ev of leerEventos(ultimo, dir)) {
      ultimo = Math.max(ultimo, Number(ev.fecha) || ultimo);
      try { alEvento(ev); } catch { /* la UI no debe romper el vigilante */ }
    }
  };
  try {
    fs.mkdirSync(dir, { recursive: true });
    watcher = fs.watch(dir, (_tipo, archivo) => { if (!archivo || String(archivo).startsWith('eventos')) revisar(); });
  } catch { watcher = null; }
  const t = setInterval(revisar, intervaloMs);
  if (t.unref) t.unref();
  return () => { clearInterval(t); if (watcher) watcher.close(); };
}

/** Preferencias del Launcher sobre el Clipper (archivo en userData). */
// vozActiva: comando «saca clip» · subidaAuto: cada clip nuevo a clips.vants.cc · youtubeAuto: y a YouTube (usa créditos).
const PREFS_POR_DEFECTO = {
  autoIniciar: false, modo: 'instant-replay', detenerAlSalir: false, notificarClips: true,
  vozActiva: false, subidaAuto: false, youtubeAuto: false, youtubePrivacidad: 'unlisted', clipsPublicos: true,
};

function leerPrefs(archivo) {
  try { return { ...PREFS_POR_DEFECTO, ...JSON.parse(fs.readFileSync(archivo, 'utf8')) }; } catch { return { ...PREFS_POR_DEFECTO }; }
}

function guardarPrefs(archivo, cambios) {
  const actual = leerPrefs(archivo);
  const limpio = {};
  if (typeof cambios.autoIniciar === 'boolean') limpio.autoIniciar = cambios.autoIniciar;
  if (typeof cambios.detenerAlSalir === 'boolean') limpio.detenerAlSalir = cambios.detenerAlSalir;
  if (typeof cambios.notificarClips === 'boolean') limpio.notificarClips = cambios.notificarClips;
  for (const k of ['vozActiva', 'subidaAuto', 'youtubeAuto', 'clipsPublicos']) if (typeof cambios[k] === 'boolean') limpio[k] = cambios[k];
  if (['public', 'unlisted', 'private'].includes(cambios.youtubePrivacidad)) limpio.youtubePrivacidad = cambios.youtubePrivacidad;
  if (['instant-replay', 'valorant', 'open'].includes(cambios.modo)) limpio.modo = cambios.modo;
  const nuevo = { ...actual, ...limpio };
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, JSON.stringify(nuevo, null, 2));
  return nuevo;
}

module.exports = {
  LATIDO_MAX_MS, PREFS_POR_DEFECTO,
  carpetaPuente, carpetaClipper, leerEstado, clipperVivo, resumen, enviarOrden, leerEventos,
  carpetasClips, raicesPermitidas, listarClipsClipper, vigilarEventos, leerPrefs, guardarPrefs,
};
