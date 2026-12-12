'use strict';
/**
 * Inicio de sesión dentro de VANTS PC, sin abrir el navegador.
 * - Google y Discord: ventana propia del launcher contra vants.cc/auth/<proveedor>/start?native=1.
 *   Al terminar, el servidor redirige a cc.vants.app://auth-callback?rt=… ; el launcher intercepta ese
 *   enlace, cierra la ventana y canjea el refresh token por la sesión (POST /int/auth/refresh).
 * - Windows Hello: el refresh token se guarda cifrado con Windows (safeStorage/DPAPI) y solo se usa
 *   tras verificar al usuario con Windows Hello (cara, huella o PIN) vía UserConsentVerifier.
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const SITE = 'https://vants.cc';
const PROVEEDORES = new Set(['google', 'discord']);
// Google rechaza los navegadores integrados que se anuncian como Electron.
const UA_NAVEGADOR = (ua) => ua.replace(/\s?Electron\/\S+/i, '').replace(/\s?VANTS\/\S+/i, '');

async function canjear(refreshToken) {
  const r = await fetch(SITE + '/int/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: SITE },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok || !j.access_token || !j.user) return { ok: false, error: j.error || 'http_' + r.status };
  return { ok: true, token: j.access_token, refreshToken: j.refresh_token, user: j.user };
}

function crearAuthLauncher({ app, BrowserWindow, safeStorage, getParent, icono }) {
  const archivoHello = () => path.join(app.getPath('userData'), 'hello-sesion.bin');
  let ventana = null;
  // Último refresh token de esta ejecución (solo en memoria; nunca se devuelve a la página).
  let ultimoRt = null;
  const recordar = (rt) => {
    if (typeof rt !== 'string' || rt.length < 20) return;
    ultimoRt = rt;
    // Con Windows Hello activado, la sesión guardada sigue a la más reciente.
    if (fs.existsSync(archivoHello())) guardarRt(rt);
  };

  /** Guarda el refresh token cifrado (solo si Windows Hello está activado en este PC). */
  function guardarRt(rt) {
    if (!rt || !safeStorage.isEncryptionAvailable()) return false;
    fs.writeFileSync(archivoHello(), safeStorage.encryptString(rt));
    return true;
  }
  function leerRt() {
    try {
      return safeStorage.decryptString(fs.readFileSync(archivoHello()));
    } catch {
      return null;
    }
  }
  const helloActivo = () => fs.existsSync(archivoHello());

  function oauth(proveedor) {
    if (!PROVEEDORES.has(proveedor)) return Promise.resolve({ ok: false, error: 'proveedor_no_valido' });
    if (ventana && !ventana.isDestroyed()) ventana.close();
    return new Promise((resolve) => {
      let hecho = false;
      const win = new BrowserWindow({
        width: 520,
        height: 720,
        parent: getParent() || undefined,
        modal: false,
        autoHideMenuBar: true,
        backgroundColor: '#08080A',
        title: proveedor === 'google' ? 'VANTS · Entrar con Google' : 'VANTS · Entrar con Discord',
        icon: icono,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:vants-auth' },
      });
      ventana = win;
      const wc = win.webContents;
      wc.setUserAgent(UA_NAVEGADOR(wc.getUserAgent()));
      // Las ventanas emergentes del proveedor (p. ej. ayuda) no salen del launcher.
      wc.setWindowOpenHandler(() => ({ action: 'deny' }));

      const terminar = async (res) => {
        if (hecho) return;
        hecho = true;
        if (!win.isDestroyed()) win.close();
        resolve(res);
      };
      const mirar = (e, url) => {
        if (/^cc\.vants\.app:\/\/auth-callback/i.test(url)) {
          e.preventDefault();
          const rt = new URL(url).searchParams.get('rt');
          if (!rt) return void terminar({ ok: false, error: 'sin_token' });
          void canjear(rt).then((s) => {
            if (s.ok) recordar(s.refreshToken);
            terminar(s.ok ? { ok: true, session: { token: s.token, user: s.user } } : s);
          });
          return;
        }
        const u = (() => { try { return new URL(url); } catch { return null; } })();
        if (u && u.hostname === 'vants.cc' && u.pathname === '/entrar' && u.searchParams.get('auth_error')) {
          e.preventDefault();
          terminar({ ok: false, error: u.searchParams.get('auth_error') });
        }
      };
      wc.on('will-redirect', mirar);
      wc.on('will-navigate', mirar);
      win.on('closed', () => { ventana = null; terminar({ ok: false, error: 'cancelado' }); });
      win.loadURL(`${SITE}/auth/${proveedor}/start?native=1`).catch(() => terminar({ ok: false, error: 'red_no_disponible' }));
    });
  }

  /**
   * «Conectar con Riot» (VALORANT): abre el inicio de sesión de Riot dentro del launcher.
   * El servidor guarda la cuenta al volver; aquí solo se espera a la página final
   * (vants.cc/auth/riot/listo) y se cierra la ventana.
   */
  function riotConectar(url) {
    let u;
    try { u = new URL(String(url || '')); } catch { return Promise.resolve({ ok: false, error: 'url_no_valida' }); }
    if (u.protocol !== 'https:' || u.hostname !== 'auth.riotgames.com') return Promise.resolve({ ok: false, error: 'url_no_valida' });
    if (ventana && !ventana.isDestroyed()) ventana.close();
    return new Promise((resolve) => {
      let hecho = false;
      const win = new BrowserWindow({
        width: 520, height: 760, parent: getParent() || undefined, modal: false, autoHideMenuBar: true,
        backgroundColor: '#08080A', title: 'VANTS · Conectar con Riot', icon: icono,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:vants-auth' },
      });
      ventana = win;
      const wc = win.webContents;
      wc.setUserAgent(UA_NAVEGADOR(wc.getUserAgent()));
      wc.setWindowOpenHandler(() => ({ action: 'deny' }));
      const terminar = (res, espera = 0) => {
        if (hecho) return;
        hecho = true;
        setTimeout(() => { if (!win.isDestroyed()) win.close(); }, espera);
        resolve(res);
      };
      const mirar = (_e, dest) => {
        const d = (() => { try { return new URL(dest); } catch { return null; } })();
        if (!d || d.hostname !== 'vants.cc' || d.pathname !== '/auth/riot/listo') return;
        // Se deja ver la página «cuenta conectada» un momento antes de cerrar.
        if (d.searchParams.get('ok') === '1') terminar({ ok: true, riot: d.searchParams.get('nick') || null }, 1800);
        else terminar({ ok: false, error: d.searchParams.get('error') || 'error' }, 2500);
      };
      wc.on('did-navigate', mirar);
      wc.on('will-redirect', mirar);
      win.on('closed', () => { ventana = null; terminar({ ok: false, error: 'cancelado' }); });
      win.loadURL(u.toString()).catch(() => terminar({ ok: false, error: 'red_no_disponible' }));
    });
  }

  /** Windows Hello mediante UserConsentVerifier (WinRT) en un PowerShell oculto. */
  function hello(accion) {
    if (process.platform !== 'win32') return Promise.resolve('NoDisponible');
    const metodo = accion === 'verificar'
      ? "[Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync('Entrar a VANTS con Windows Hello')"
      : '[Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()';
    const tipo = accion === 'verificar' ? 'UserConsentVerificationResult' : 'UserConsentVerifierAvailability';
    const script = [
      '$ErrorActionPreference="Stop"',
      'Add-Type -AssemblyName System.Runtime.WindowsRuntime',
      '$null=[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime]',
      "$m=[System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'}|Select-Object -First 1",
      `$t=$m.MakeGenericMethod([Windows.Security.Credentials.UI.${tipo}]).Invoke($null,@(${metodo}))`,
      '$null=$t.Wait(-1)',
      'Write-Output $t.Result',
    ].join(';');
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { windowsHide: true, timeout: 120000 },
        (err, stdout) => resolve(err ? 'Error' : String(stdout || '').trim() || 'Error'));
    });
  }

  async function helloEstado() {
    const disp = await hello('disponible');
    return { disponible: disp === 'Available', motivo: disp, activo: helloActivo() };
  }

  /** Activa Windows Hello para la sesión actual: verifica al usuario y guarda el refresh token cifrado. */
  async function helloActivar() {
    const rt = ultimoRt;
    if (!rt) return { ok: false, error: 'sin_sesion_renovable' };
    if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'cifrado_no_disponible' };
    const v = await hello('verificar');
    if (v !== 'Verified') return { ok: false, error: v === 'Canceled' ? 'cancelado' : 'hello_' + v };
    return guardarRt(rt) ? { ok: true } : { ok: false, error: 'no_guardado' };
  }

  async function helloEntrar() {
    if (!helloActivo()) return { ok: false, error: 'hello_no_activado' };
    const v = await hello('verificar');
    if (v !== 'Verified') return { ok: false, error: v === 'Canceled' ? 'cancelado' : 'hello_' + v };
    const rt = leerRt();
    if (!rt) return { ok: false, error: 'hello_no_activado' };
    const s = await canjear(rt);
    if (!s.ok) {
      // Sesión caducada o cerrada en otro sitio: hay que entrar de nuevo y volver a activarlo.
      if (s.error === 'sin_sesion' || /revoc|expir|invalid/i.test(s.error || '')) helloQuitar();
      return s;
    }
    recordar(s.refreshToken);
    return { ok: true, session: { token: s.token, user: s.user } };
  }

  function helloQuitar() {
    try { fs.unlinkSync(archivoHello()); } catch { /* no estaba activado */ }
    return { ok: true };
  }

  function olvidar() { ultimoRt = null; }

  return { oauth, riotConectar, helloEstado, helloActivar, helloEntrar, helloQuitar, recordar, olvidar };
}

module.exports = { crearAuthLauncher, canjear };
