// apps/desktop/visorDirecto.js
// Visor de directos dentro de VANTS PC: reproductor + chat de Twitch o Kick en una
// ventana del propio launcher (WebContentsView), sin abrir el navegador.
'use strict';

const CANAL_VALIDO = /^[a-zA-Z0-9_]{2,40}$/;

/** URLs del reproductor y del chat para una plataforma y canal. null si no es válido. */
function urlsDirecto(plataforma, canal) {
  const p = String(plataforma || '').toLowerCase();
  const c = String(canal || '').trim();
  if (!CANAL_VALIDO.test(c)) return null;
  if (p === 'twitch') {
    return {
      // El reproductor de Twitch, como página principal, acepta parent=twitch.tv.
      player: `https://player.twitch.tv/?channel=${encodeURIComponent(c)}&parent=twitch.tv&autoplay=true&muted=false`,
      chat: `https://www.twitch.tv/popout/${encodeURIComponent(c)}/chat?darkpopout`,
    };
  }
  if (p === 'kick') {
    return {
      player: `https://player.kick.com/${encodeURIComponent(c)}?autoplay=true`,
      chat: `https://kick.com/popout/${encodeURIComponent(c)}/chat`,
    };
  }
  return null;
}

/** Reparte el área: reproductor a la izquierda y chat de 340 px a la derecha (oculto si es estrecho). */
function repartir(ancho, alto, conChat = true) {
  const chat = conChat && ancho >= 900 ? 340 : 0;
  return {
    player: { x: 0, y: 0, width: Math.max(320, ancho - chat), height: alto },
    chat: { x: ancho - chat, y: 0, width: chat, height: alto },
  };
}

const visores = new Map();

/**
 * Abre (o enfoca) el visor de un canal.
 * @param {{ BrowserWindow: any, WebContentsView: any, parent?: any, plataforma: string, canal: string, nombre?: string, icono?: string }} o
 */
function abrirVisorDirecto(o) {
  const urls = urlsDirecto(o.plataforma, o.canal);
  if (!urls) return { ok: false, error: 'canal_no_valido' };
  const clave = `${String(o.plataforma).toLowerCase()}:${String(o.canal).toLowerCase()}`;
  const abierto = visores.get(clave);
  if (abierto && !abierto.isDestroyed()) {
    abierto.show();
    abierto.focus();
    return { ok: true, reutilizado: true };
  }

  const win = new o.BrowserWindow({
    width: 1320,
    height: 780,
    minWidth: 720,
    minHeight: 420,
    parent: o.parent || undefined,
    autoHideMenuBar: true,
    backgroundColor: '#07070A',
    title: `VANTS · En directo · ${o.nombre || o.canal}`,
    icon: o.icono,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const crearVista = (url) => {
    const v = new o.WebContentsView({ webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
    v.setBackgroundColor('#07070A');
    // Todo se queda dentro del launcher: sin ventanas emergentes ni navegador externo.
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    v.webContents.loadURL(url).catch(() => {});
    win.contentView.addChildView(v);
    return v;
  };
  const player = crearVista(urls.player);
  const chat = crearVista(urls.chat);
  const ajustar = () => {
    const [ancho, alto] = win.getContentSize();
    const r = repartir(ancho, alto, true);
    player.setBounds(r.player);
    chat.setBounds(r.chat);
  };
  ajustar();
  win.on('resize', ajustar);
  win.on('closed', () => {
    visores.delete(clave);
    try { player.webContents.close(); chat.webContents.close(); } catch { /* ya cerradas */ }
  });
  visores.set(clave, win);
  return { ok: true };
}

module.exports = { urlsDirecto, repartir, abrirVisorDirecto };
