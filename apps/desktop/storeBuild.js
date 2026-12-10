/**
 * VANTS PC — Detección del build de Microsoft Store (AppX/MSIX)
 * -----------------------------------------------------------------------------
 * Microsoft Store no permite que una app se actualice fuera de la Store, y un
 * paquete AppX/MSIX tampoco puede instalar un NSIS. Este módulo decide si el
 * proceso corre empaquetado como app de la Store para apagar electron-updater y
 * cualquier instalador externo (.exe descargado de GitHub).
 *
 * Electron (>= 45) marca `process.windowsStore === true` cuando corre como
 * paquete MSIX (incluido AppX de la Store). Como respaldo se mira la ruta del
 * ejecutable: los paquetes MSIX siempre se instalan en `...\WindowsApps\...`.
 */

'use strict';

/**
 * @param {{ windowsStore?: unknown, execPath?: unknown, platform?: unknown }} [info]
 * @returns {boolean}
 */
function esBuildTienda(info = {}) {
  const { windowsStore, execPath, platform } = info || {};
  if (platform && platform !== 'win32') return false;
  if (windowsStore === true) return true;
  const exe = String(execPath || '').replace(/\//g, '\\').toLowerCase();
  return exe.includes('\\windowsapps\\');
}

/** Detección sobre el proceso real (o uno simulado en tests). */
function detectarBuildTienda(proc = process) {
  return esBuildTienda({
    windowsStore: proc && proc.windowsStore,
    execPath: proc && proc.execPath,
    platform: proc && proc.platform,
  });
}

/**
 * El auto-actualizador (GitHub Releases) solo corre en el instalador NSIS oficial:
 * empaquetado, con electron-updater disponible y fuera de la Store.
 */
function actualizadorPermitido({ tienda, empaquetado, hayActualizador } = {}) {
  return Boolean(hayActualizador) && Boolean(empaquetado) && !tienda;
}

/** Descargar y ejecutar instaladores externos (.exe) solo fuera de la Store. */
function instaladorExternoPermitido({ tienda } = {}) {
  return !tienda;
}

module.exports = {
  esBuildTienda,
  detectarBuildTienda,
  actualizadorPermitido,
  instaladorExternoPermitido,
};
