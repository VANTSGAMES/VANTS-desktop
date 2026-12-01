// apps/desktop/nubeClips.js
// Subida de clips de VANTS PC a VANTS Clipper Cloud (https://clips.vants.cc) y publicación
// en YouTube a través de int.vants.cc (mismo almacén: el clip no se vuelve a subir).
// Sin dependencias de Electron para poder probarlo con node:test.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');

const NUBE = 'https://clips.vants.cc';
const INT = 'https://int.vants.cc';
const MAX_BYTES = 95 * 1024 * 1024;
const MIME = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska' };
const JUEGOS = {
  valorant: 'VALORANT', cs2: 'Counter-Strike 2', fortnite: 'Fortnite', lol: 'League of Legends', warzone: 'Call of Duty: Warzone',
  fc27: 'EA SPORTS FC', freefire: 'Free Fire', wildrift: 'Wild Rift', mlbb: 'Mobile Legends',
};

/** Juego a partir del nombre o la ruta del clip (los clips del Clipper llevan el juego en el nombre). */
function juegoDeRuta(ruta) {
  const n = path.basename(String(ruta || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/valorant/.test(n)) return 'valorant';
  if (/cs2|counterstrike/.test(n)) return 'cs2';
  if (/fortnite/.test(n)) return 'fortnite';
  if (/leagueoflegends|\blol/.test(n)) return 'lol';
  if (/warzone|callofduty|cod/.test(n)) return 'warzone';
  if (/fc2[0-9]|eafc|fifa/.test(n)) return 'fc27';
  if (/freefire/.test(n)) return 'freefire';
  if (/wildrift/.test(n)) return 'wildrift';
  return 'otro';
}

/** Título automático: «VALORANT · Jugada VANTS · 01/12 21:40». */
function tituloAuto(ruta, fecha = new Date()) {
  const juego = JUEGOS[juegoDeRuta(ruta)] || 'Gaming';
  const dd = String(fecha.getDate()).padStart(2, '0');
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const hh = String(fecha.getHours()).padStart(2, '0');
  const mi = String(fecha.getMinutes()).padStart(2, '0');
  return `${juego} · Jugada VANTS · ${dd}/${mm} ${hh}:${mi}`;
}

/** Comprueba que el archivo se puede subir. Devuelve { ok, bytes, mime } o { ok:false, error }. */
function validarArchivo(ruta, fsImpl = fs) {
  const mime = MIME[path.extname(String(ruta || '')).toLowerCase()];
  if (!mime) return { ok: false, error: 'formato_no_admitido' };
  let st;
  try { st = fsImpl.statSync(ruta); } catch { return { ok: false, error: 'archivo_no_encontrado' }; }
  if (!st.isFile() || st.size === 0) return { ok: false, error: 'archivo_no_encontrado' };
  if (st.size > MAX_BYTES) return { ok: false, error: 'clip_demasiado_grande', max_mb: 95 };
  return { ok: true, bytes: st.size, mime };
}

const tokenValido = (t) => typeof t === 'string' && t.length >= 16 && t.length <= 8192 && !/\s/.test(t);

/** Sube el vídeo por streaming a clips.vants.cc. */
async function subirClip({ ruta, token, titulo, juego, publico = true, fetchImpl = fetch, fsImpl = fs }) {
  if (!tokenValido(token)) return { ok: false, error: 'sin_sesion' };
  const v = validarArchivo(ruta, fsImpl);
  if (!v.ok) return v;
  const cuerpo = Readable.toWeb(fsImpl.createReadStream(ruta));
  const r = await fetchImpl(NUBE + '/v1/clips?origen=vants-pc', {
    method: 'PUT',
    headers: {
      authorization: 'Bearer ' + token,
      'content-type': v.mime,
      'content-length': String(v.bytes),
      'x-clip-titulo': encodeURIComponent(String(titulo || tituloAuto(ruta)).slice(0, 100)),
      'x-clip-juego': String(juego || juegoDeRuta(ruta)),
      'x-clip-publico': publico ? '1' : '0',
    },
    body: cuerpo,
    duplex: 'half',
    signal: AbortSignal.timeout(10 * 60_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) return { ok: false, error: j.error || 'nube_' + r.status };
  return { ok: true, id: j.id, video: j.video, mb: j.mb };
}

/** Miniatura JPEG del clip (la genera Electron). */
async function subirMiniatura({ id, token, jpeg, fetchImpl = fetch }) {
  if (!/^[a-f0-9]{32}$/.test(String(id || '')) || !tokenValido(token) || !jpeg || !jpeg.length) return { ok: false };
  const r = await fetchImpl(`${NUBE}/v1/clips/${id}/mini`, { method: 'PUT', headers: { authorization: 'Bearer ' + token, 'content-type': 'image/jpeg' }, body: jpeg, signal: AbortSignal.timeout(30_000) });
  return { ok: r.ok };
}

/** Publica en YouTube un clip que ya está en la nube (usa créditos VANTS). */
async function publicarYoutube({ id, token, titulo, descripcion, privacidad = 'unlisted', fetchImpl = fetch }) {
  if (!/^[a-f0-9]{32}$/.test(String(id || ''))) return { ok: false, error: 'clip_invalido' };
  if (!tokenValido(token)) return { ok: false, error: 'sin_sesion' };
  const priv = ['public', 'unlisted', 'private'].includes(privacidad) ? privacidad : 'unlisted';
  const r = await fetchImpl(INT + '/youtube/subir', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({
      clip_id: id,
      titulo: String(titulo || 'Jugada VANTS').slice(0, 100),
      descripcion: String(descripcion || 'Clip capturado con VANTS PC · https://vants.cc').slice(0, 4000),
      etiquetas: ['VANTS', 'gaming', 'clip'],
      privacidad: priv,
    }),
    signal: AbortSignal.timeout(5 * 60_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) return { ok: false, error: j.error || 'youtube_' + r.status };
  return { ok: true, url: j.url, video_id: j.video_id };
}

/** Registro local de clips subidos (evita subir dos veces y muestra el estado en Clips PC). */
function crearRegistro(archivo, fsImpl = fs) {
  const leer = () => { try { const d = JSON.parse(fsImpl.readFileSync(archivo, 'utf8')); return d && typeof d === 'object' ? d : {}; } catch { return {}; } };
  return {
    todo: leer,
    de: (ruta) => leer()[path.resolve(ruta)] || null,
    guardar(ruta, datos) {
      const d = leer();
      const k = path.resolve(ruta);
      d[k] = { ...(d[k] || {}), ...datos, actualizado: Date.now() };
      // Solo las 500 entradas más recientes.
      const orden = Object.entries(d).sort((a, b) => (b[1].actualizado || 0) - (a[1].actualizado || 0)).slice(0, 500);
      fsImpl.mkdirSync(path.dirname(archivo), { recursive: true });
      fsImpl.writeFileSync(archivo, JSON.stringify(Object.fromEntries(orden)));
      return d[k];
    },
  };
}

module.exports = { NUBE, INT, MAX_BYTES, juegoDeRuta, tituloAuto, validarArchivo, subirClip, subirMiniatura, publicarYoutube, crearRegistro };
