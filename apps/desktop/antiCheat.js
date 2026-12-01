// apps/desktop/antiCheat.js
// Estado real de los anti-cheat oficiales en Windows: activo, instalado (detenido) o no instalado.
// Consulta servicios y controladores con `sc query` y procesos con `tasklist` (sin privilegios de administrador).
'use strict';

const { execFile } = require('node:child_process');
const { OFFICIAL_ANTICHEATS } = require('./shieldHeartbeat');

/** Interpreta la salida de `sc query <nombre>`: 'running' | 'stopped' | 'missing' | 'unknown'. */
function parsearScQuery(stdout, codigoError) {
  const txt = String(stdout || '');
  // 1060: el servicio o controlador no existe (no instalado)
  if (codigoError === 1060 || /1060/.test(txt) && /FAILED|ERROR|no existe|does not exist/i.test(txt)) return 'missing';
  const m = txt.match(/STATE\s*:\s*(\d+)/i) || txt.match(/ESTADO\s*:\s*(\d+)/i);
  if (!m) return 'unknown';
  const n = Number(m[1]);
  if (n === 4) return 'running';
  if (n === 1) return 'stopped';
  return 'running'; // 2 start pending, 3 stop pending, 5-7: en transición; se trata como cargado
}

function scQuery(nombre) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve('unknown');
    execFile('sc', ['query', nombre], { timeout: 3000, windowsHide: true }, (err, stdout) => {
      resolve(parsearScQuery(stdout, err && typeof err.code === 'number' ? err.code : undefined));
    });
  });
}

/**
 * Combina servicios y procesos en un estado por anti-cheat.
 * @param {Set<string>} procesos nombres de proceso en minúsculas
 * @param {(nombre: string) => Promise<string>} consultar consulta de servicio (inyectable en tests)
 */
async function estadoAntiCheats(procesos, consultar = scQuery) {
  const out = [];
  for (const ac of OFFICIAL_ANTICHEATS) {
    const servicios = {};
    for (const svc of ac.services || []) servicios[svc] = await consultar(svc);
    const proceso = (ac.procs || []).some((p) => procesos.has(p));
    const valores = Object.values(servicios);
    const estado = proceso || valores.includes('running') ? 'activo' : valores.includes('stopped') ? 'instalado' : valores.every((v) => v === 'unknown') ? 'desconocido' : 'no_instalado';
    out.push({ id: ac.id, name: ac.name, juegos: ac.juegos || [], estado, servicios, proceso });
  }
  return out;
}

module.exports = { parsearScQuery, scQuery, estadoAntiCheats };
