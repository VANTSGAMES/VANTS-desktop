import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parsearLinea, scriptReconocedor, comandoCodificado, crearVoz, FRASES } = require("../apps/desktop/vozClip.js");

test("parsearLinea: listo, clip, error y basura", () => {
  assert.deepEqual(parsearLinea("LISTO es-ES"), { tipo: "listo", cultura: "es-ES" });
  assert.deepEqual(parsearLinea("CLIP 0,87 saca clip\r"), { tipo: "clip", confianza: 0.87, texto: "saca clip" });
  assert.deepEqual(parsearLinea("CLIP 0.6 vants clip"), { tipo: "clip", confianza: 0.6, texto: "vants clip" });
  assert.deepEqual(parsearLinea("ERROR sin_microfono"), { tipo: "error", codigo: "sin_microfono" });
  assert.equal(parsearLinea("Add-Type : algo raro"), null);
  assert.equal(parsearLinea(""), null);
});

test("el script usa gramática cerrada + descarte de ruido, solo en juego y micro por defecto", () => {
  const s = scriptReconocedor();
  assert.match(s, /System\.Speech/);
  assert.match(s, /DictationGrammar/);
  assert.match(s, /Test-JuegoActivo/);
  assert.match(s, /GetForegroundWindow/);
  assert.match(s, /\$soloEnJuego = \$true/);
  assert.match(s, /SetInputToDefaultAudioDevice/);
  assert.match(s, /EndSilenceTimeout = \[TimeSpan\]::FromMilliseconds\(150\)/);
  for (const f of FRASES.es) assert.ok(s.includes(`'${f}'`), f);
  // Nada de red: el reconocimiento es local.
  assert.doesNotMatch(s, /Invoke-WebRequest|Net\.WebClient|http/i);
  const dec = Buffer.from(comandoCodificado(), "base64").toString("utf16le");
  assert.equal(dec, s);
});

function hijoFalso() {
  const h = new EventEmitter() as EventEmitter & { stdout: EventEmitter & { setEncoding: () => void }; kill: () => void; matado: boolean };
  h.stdout = Object.assign(new EventEmitter(), { setEncoding() {} });
  h.matado = false;
  h.kill = () => { h.matado = true; h.emit("exit", 0); };
  return h;
}

test("crearVoz: lanza PowerShell oculto, dispara clips con antirrebote y se detiene", () => {
  const hijos: ReturnType<typeof hijoFalso>[] = [];
  const llamadas: { cmd: string; args: string[]; o: { windowsHide: boolean } }[] = [];
  let t = 1_000_000;
  const clips: { texto: string }[] = [];
  const estados: { escuchando?: boolean; cultura?: string | null }[] = [];
  const voz = crearVoz({
    plataforma: "win32",
    ahora: () => t,
    spawn: (cmd: string, args: string[], o: { windowsHide: boolean }) => { llamadas.push({ cmd, args, o }); const h = hijoFalso(); hijos.push(h); return h; },
    alClip: (d: { texto: string }) => clips.push(d),
    alEstado: (e: { escuchando?: boolean; cultura?: string | null }) => estados.push(e),
  });
  voz.iniciar();
  assert.equal(llamadas[0].cmd, "powershell.exe");
  assert.ok(llamadas[0].args.includes("-EncodedCommand"));
  assert.ok(llamadas[0].args.includes("Hidden"));
  assert.equal(llamadas[0].o.windowsHide, true);
  hijos[0].stdout.emit("data", "LISTO es-ES\r\nCLIP 0.91 saca ");
  hijos[0].stdout.emit("data", "clip\r\n");
  assert.equal(voz.estado().escuchando, true);
  assert.equal(voz.estado().cultura, "es-ES");
  assert.deepEqual(clips.map((c) => c.texto), ["saca clip"]);
  t += 500; // repetido enseguida: se ignora
  hijos[0].stdout.emit("data", "CLIP 0.9 saca clip\n");
  t += 3000;
  hijos[0].stdout.emit("data", "CLIP 0.8 guarda clip\n");
  assert.deepEqual(clips.map((c) => c.texto), ["saca clip", "guarda clip"]);
  voz.detener();
  assert.equal(hijos[0].matado, true);
  assert.equal(voz.estado().activo, false);
  assert.equal(llamadas.length, 1, "detenido a propósito: no se reinicia");
});

test("crearVoz: fuera de Windows no lanza nada; sin micrófono no reintenta", () => {
  let lanzados = 0;
  const mac = crearVoz({ plataforma: "darwin", spawn: () => { lanzados++; return hijoFalso(); }, alClip() {} });
  assert.equal(mac.iniciar().error, "solo_windows");
  assert.equal(lanzados, 0);
  const hijos: ReturnType<typeof hijoFalso>[] = [];
  const win = crearVoz({ plataforma: "win32", spawn: () => { const h = hijoFalso(); hijos.push(h); return h; }, alClip() {} });
  win.iniciar();
  hijos[0].stdout.emit("data", "ERROR sin_microfono\n");
  hijos[0].emit("exit", 3);
  assert.equal(win.estado().error, "sin_microfono");
  assert.equal(hijos.length, 1);
  win.detener();
});
