import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nube = require("../apps/desktop/nubeClips.js");
const TOKEN = "eyJhbGciOiJSUzI1NiJ9.prueba.firma";

test("juego y título automáticos a partir del nombre del clip", () => {
  assert.equal(nube.juegoDeRuta("C:/x/VALORANT_2026-12-01_21-40-03.mp4"), "valorant");
  assert.equal(nube.juegoDeRuta("replay_cs2_ace.mp4"), "cs2");
  assert.equal(nube.juegoDeRuta("algo.mp4"), "otro");
  assert.equal(nube.tituloAuto("VALORANT_x.mp4", new Date(2026, 11, 1, 21, 40)), "VALORANT · Jugada VANTS · 01/12 21:40");
  assert.equal(nube.tituloAuto("x.mp4", new Date(2026, 0, 5, 9, 3)), "Gaming · Jugada VANTS · 05/01 09:03");
});

test("validarArchivo: formato, existencia y límite de 95 MB", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nube-"));
  const f = path.join(dir, "a.mp4");
  fs.writeFileSync(f, Buffer.alloc(10));
  assert.deepEqual(nube.validarArchivo(f), { ok: true, bytes: 10, mime: "video/mp4" });
  assert.equal(nube.validarArchivo(path.join(dir, "a.exe")).error, "formato_no_admitido");
  assert.equal(nube.validarArchivo(path.join(dir, "no.mp4")).error, "archivo_no_encontrado");
  const grande = { statSync: () => ({ isFile: () => true, size: nube.MAX_BYTES + 1 }) };
  assert.equal(nube.validarArchivo(f, grande).error, "clip_demasiado_grande");
});

test("subirClip envía el vídeo por streaming con sus metadatos (servidor HTTP real)", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nube-"));
  const f = path.join(dir, "VALORANT_ace.mp4");
  const datos = Buffer.from(Array.from({ length: 300_000 }, (_, i) => i % 251));
  fs.writeFileSync(f, datos);
  let recibido: { url?: string; h?: http.IncomingHttpHeaders; bytes?: Buffer } = {};
  const srv = http.createServer((req, res) => {
    const trozos: Buffer[] = [];
    req.on("data", (c) => trozos.push(c));
    req.on("end", () => {
      recibido = { url: req.url, h: req.headers, bytes: Buffer.concat(trozos) };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ ok: true, id: "a".repeat(32), video: "https://clips.vants.cc/v1/archivo/" + "a".repeat(32), mb: 0.3 }));
    });
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  const puerto = (srv.address() as { port: number }).port;
  const fetchLocal = (url: string, o: RequestInit) => fetch(url.replace("https://clips.vants.cc", `http://127.0.0.1:${puerto}`), o);
  try {
    const r = await nube.subirClip({ ruta: f, token: TOKEN, titulo: "Ace 100% limpio", fetchImpl: fetchLocal });
    assert.equal(r.ok, true);
    assert.equal(r.id, "a".repeat(32));
    assert.equal(recibido.url, "/v1/clips?origen=vants-pc");
    assert.equal(recibido.h?.authorization, "Bearer " + TOKEN);
    assert.equal(recibido.h?.["content-type"], "video/mp4");
    assert.equal(decodeURIComponent(String(recibido.h?.["x-clip-titulo"])), "Ace 100% limpio");
    assert.equal(recibido.h?.["x-clip-juego"], "valorant");
    assert.ok(recibido.bytes?.equals(datos), "el vídeo llega íntegro");
  } finally {
    srv.close();
  }
});

test("sin sesión no se sube nada y YouTube pide un clip válido", async () => {
  let llamadas = 0;
  const f = async () => { llamadas++; return new Response("{}"); };
  assert.equal((await nube.subirClip({ ruta: "x.mp4", token: "", fetchImpl: f })).error, "sin_sesion");
  assert.equal((await nube.publicarYoutube({ id: "nope", token: TOKEN, fetchImpl: f })).error, "clip_invalido");
  assert.equal(llamadas, 0);
});

test("publicarYoutube usa int.vants.cc con privacidad no listada por defecto", async () => {
  let cuerpo: Record<string, unknown> = {};
  let url = "";
  const f = async (u: string, o: RequestInit) => { url = u; cuerpo = JSON.parse(String(o.body)); return Response.json({ ok: true, url: "https://youtu.be/abc", video_id: "abc" }); };
  const r = await nube.publicarYoutube({ id: "b".repeat(32), token: TOKEN, titulo: "Jugada", fetchImpl: f });
  assert.deepEqual(r, { ok: true, url: "https://youtu.be/abc", video_id: "abc" });
  assert.equal(url, "https://int.vants.cc/youtube/subir");
  assert.equal(cuerpo.clip_id, "b".repeat(32));
  assert.equal(cuerpo.privacidad, "unlisted");
  const err = async () => new Response(JSON.stringify({ ok: false, error: "creditos_insuficientes" }), { status: 402 });
  assert.equal((await nube.publicarYoutube({ id: "b".repeat(32), token: TOKEN, fetchImpl: err })).error, "creditos_insuficientes");
});

test("registro local: guarda, recupera por ruta y limita a 500", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nube-"));
  const reg = nube.crearRegistro(path.join(dir, "r.json"));
  reg.guardar(path.join(dir, "a.mp4"), { id: "1" });
  reg.guardar(path.join(dir, "a.mp4"), { youtube: "https://youtu.be/x" });
  assert.equal(reg.de(path.join(dir, "a.mp4")).id, "1");
  assert.equal(reg.de(path.join(dir, "a.mp4")).youtube, "https://youtu.be/x");
  for (let i = 0; i < 510; i++) reg.guardar(path.join(dir, `c${i}.mp4`), { id: String(i) });
  assert.equal(Object.keys(reg.todo()).length, 500);
});
