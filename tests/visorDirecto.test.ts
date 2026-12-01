import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { urlsDirecto, repartir, abrirVisorDirecto } = require("../apps/desktop/visorDirecto.js");

test("urlsDirecto: Twitch y Kick con reproductor y chat", () => {
  const t = urlsDirecto("twitch", "feisreal");
  assert.match(t.player, /^https:\/\/player\.twitch\.tv\/\?channel=feisreal&parent=twitch\.tv/);
  assert.match(t.chat, /twitch\.tv\/popout\/feisreal\/chat/);
  const k = urlsDirecto("Kick", "feispla");
  assert.match(k.player, /^https:\/\/player\.kick\.com\/feispla/);
  assert.match(k.chat, /kick\.com\/popout\/feispla\/chat/);
});

test("urlsDirecto: rechaza canales con caracteres raros y plataformas desconocidas", () => {
  assert.equal(urlsDirecto("twitch", "a/../b"), null);
  assert.equal(urlsDirecto("twitch", "x"), null);
  assert.equal(urlsDirecto("youtube", "canal"), null);
});

test("repartir: chat de 340 px solo si hay espacio", () => {
  assert.deepEqual(repartir(1320, 780).chat, { x: 980, y: 0, width: 340, height: 780 });
  assert.equal(repartir(800, 500).chat.width, 0);
  assert.equal(repartir(800, 500).player.width, 800);
});

test("abrirVisorDirecto: crea una ventana con dos vistas y bloquea ventanas emergentes", () => {
  const vistas: any[] = [];
  class FakeView {
    bounds: any; url = ""; handler: any;
    webContents = { setWindowOpenHandler: (h: any) => (this.handler = h), loadURL: (u: string) => { this.url = u; return Promise.resolve(); }, close() {} };
    setBackgroundColor() {}
    setBounds(b: any) { this.bounds = b; }
    constructor() { vistas.push(this); }
  }
  class FakeWin {
    static ultima: any; eventos: Record<string, any> = {}; opciones: any;
    contentView = { addChildView: () => {} };
    constructor(o: any) { this.opciones = o; FakeWin.ultima = this; }
    getContentSize() { return [1320, 780]; }
    on(e: string, f: any) { this.eventos[e] = f; }
    isDestroyed() { return false; }
    show() {} focus() {}
  }
  const r = abrirVisorDirecto({ BrowserWindow: FakeWin, WebContentsView: FakeView, plataforma: "twitch", canal: "vantcall", nombre: "VANTCALL" });
  assert.equal(r.ok, true);
  assert.equal(vistas.length, 2);
  assert.match(FakeWin.ultima.opciones.title, /En directo · VANTCALL/);
  assert.deepEqual(vistas[0].handler(), { action: "deny" });
  assert.equal(vistas[1].bounds.width, 340);
  const otra = abrirVisorDirecto({ BrowserWindow: FakeWin, WebContentsView: FakeView, plataforma: "twitch", canal: "vantcall" });
  assert.equal(otra.reutilizado, true, "el mismo canal no abre otra ventana");
  assert.equal(abrirVisorDirecto({ BrowserWindow: FakeWin, WebContentsView: FakeView, plataforma: "twitch", canal: "../x" }).ok, false);
});
