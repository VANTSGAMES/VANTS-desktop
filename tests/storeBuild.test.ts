import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const store = require('../apps/desktop/storeBuild.js');
const desktopDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'desktop');

const EXE_STORE = 'C:\\Program Files\\WindowsApps\\shopsd.VANTS_1.5.1.0_x64__abc123\\app\\VANTS.exe';
const EXE_NSIS = 'C:\\Program Files\\VANTS\\VANTS.exe';

test('esBuildTienda: process.windowsStore === true (AppX/MSIX) es la Store', () => {
  assert.equal(store.esBuildTienda({ windowsStore: true, execPath: EXE_NSIS, platform: 'win32' }), true);
});

test('esBuildTienda: respaldo por ruta \\WindowsApps\\ aunque falte windowsStore', () => {
  assert.equal(store.esBuildTienda({ execPath: EXE_STORE, platform: 'win32' }), true);
  assert.equal(store.esBuildTienda({ execPath: EXE_STORE.toLowerCase(), platform: 'win32' }), true);
  assert.equal(store.esBuildTienda({ execPath: EXE_STORE.replace(/\\/g, '/'), platform: 'win32' }), true);
});

test('esBuildTienda: instalador NSIS, dev y otras plataformas no son la Store', () => {
  assert.equal(store.esBuildTienda({ execPath: EXE_NSIS, platform: 'win32' }), false);
  assert.equal(store.esBuildTienda({ windowsStore: undefined, execPath: 'C:\\Users\\x\\AppData\\Local\\Programs\\@banterdesktop\\VANTS.exe', platform: 'win32' }), false);
  assert.equal(store.esBuildTienda({ windowsStore: 'true', execPath: EXE_NSIS, platform: 'win32' }), false);
  assert.equal(store.esBuildTienda({ windowsStore: true, execPath: EXE_STORE, platform: 'darwin' }), false);
  assert.equal(store.esBuildTienda({}), false);
  assert.equal(store.esBuildTienda(), false);
});

test('detectarBuildTienda lee windowsStore, execPath y platform del proceso', () => {
  assert.equal(store.detectarBuildTienda({ windowsStore: true, execPath: EXE_STORE, platform: 'win32' }), true);
  assert.equal(store.detectarBuildTienda({ execPath: EXE_NSIS, platform: 'win32' }), false);
  // En los tests (node, sin Electron) nunca es la Store.
  assert.equal(store.detectarBuildTienda(process), false);
});

test('actualizadorPermitido: solo NSIS empaquetado con electron-updater', () => {
  assert.equal(store.actualizadorPermitido({ tienda: false, empaquetado: true, hayActualizador: true }), true);
  assert.equal(store.actualizadorPermitido({ tienda: true, empaquetado: true, hayActualizador: true }), false);
  assert.equal(store.actualizadorPermitido({ tienda: false, empaquetado: false, hayActualizador: true }), false);
  assert.equal(store.actualizadorPermitido({ tienda: false, empaquetado: true, hayActualizador: false }), false);
  assert.equal(store.actualizadorPermitido(), false);
});

test('instaladorExternoPermitido: nunca en la Store', () => {
  assert.equal(store.instaladorExternoPermitido({ tienda: true }), false);
  assert.equal(store.instaladorExternoPermitido({ tienda: false }), true);
});

test('storeBuild.js va dentro del paquete (build.files) para que main.js lo encuentre', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
  assert.ok(pkg.build.files.includes('storeBuild.js'));
});

test('main.js corta auto-actualizador, IPC y fallback del Clipper en la Store', () => {
  const src = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
  assert.match(src, /const ES_BUILD_TIENDA = detectarBuildTienda\(process\)/);
  // electron-updater ni se carga en la Store.
  assert.match(src, /if \(!ES_BUILD_TIENDA\) \{\s*try \{\s*\(\{ autoUpdater \} = require\('electron-updater'\)\)/);
  // banter:check-updates responde { supported: false, store: true } en la Store.
  assert.match(src, /if \(ES_BUILD_TIENDA\) \{\s*return \{ supported: false, store: true/);
  // El instalador del Clipper (.exe de GitHub + /VERYSILENT) no corre en la Store.
  const iFallback = src.indexOf("instaladorExternoPermitido({ tienda: ES_BUILD_TIENDA })");
  const iFetch = src.indexOf('api.github.com/repos/feispla/Vants-Releases/releases');
  assert.ok(iFallback > 0 && iFetch > iFallback, 'el corte de la Store va antes de descargar el instalador');
  // Ninguna llamada directa al actualizador queda sin pasar por actualizadorActivo().
  assert.doesNotMatch(src, /autoUpdater && app\.isPackaged/);
});
