import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const puente = require("../apps/desktop/clipperBridge.js");

function tmp() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "vants-puente-"));
  const env = { LOCALAPPDATA: base, VANTS_PUENTE_DIR: path.join(base, "VANTSGAMES", "puente") } as NodeJS.ProcessEnv;
  return { base, env, dir: env.VANTS_PUENTE_DIR as string };
}

test("considera vivo al Clipper solo con latido reciente y activo", () => {
  const ahora = 1_000_000_000_000;
  const e = { version_puente: 1, activo: true, latido: ahora / 1000 - 5 };
  assert.equal(puente.clipperVivo(e, ahora), true);
  assert.equal(puente.clipperVivo({ ...e, latido: ahora / 1000 - 60 }, ahora), false, "latido viejo: el Clipper se colgó o cerró mal");
  assert.equal(puente.clipperVivo({ ...e, activo: false }, ahora), false);
  assert.equal(puente.clipperVivo(null, ahora), false);
});

test("lee el estado escrito por el Clipper real (contrato v1 de puente_vants.py)", (t) => {
  const { dir } = tmp();
  const clipperRepo = process.env.VANTS_CLIPPER_REPO;
  if (!clipperRepo || !fs.existsSync(path.join(clipperRepo, "puente_vants.py"))) return t.skip("VANTS_CLIPPER_REPO no disponible");
  const py = `import sys; sys.path.insert(0, ${JSON.stringify(clipperRepo)})
import puente_vants as pv
from pathlib import Path
p = pv.PuenteVants("1.4.0", {"replay": Path(${JSON.stringify(dir)}) / "r"}, base=${JSON.stringify(dir)})
p.replay_iniciado("F9", 45)
c = Path(${JSON.stringify(dir)}) / "r" / "ace.mp4"; c.parent.mkdir(parents=True); c.write_bytes(b"xx")
p.clip_guardado(c)`;
  execFileSync("python3", ["-c", py]);
  const r = puente.resumen(puente.leerEstado(dir));
  assert.equal(r.conectado, true);
  assert.equal(r.version, "1.4.0");
  assert.deepEqual(r.instantReplay, { activo: true, hotkey: "F9", duracionSeg: 45 });
  assert.equal(r.ultimoClip.nombre, "ace.mp4");
  const ev = puente.leerEventos(0, dir);
  assert.equal(ev.at(-1).tipo, "clip_guardado");
});

test("escribe órdenes válidas de forma atómica y rechaza las demás", () => {
  const { dir } = tmp();
  assert.deepEqual(puente.enviarOrden("guardar_replay", dir, 5_000), { ok: true, orden: "guardar_replay" });
  assert.equal(puente.enviarOrden("borrar_todo", dir).ok, false);
  const archivos = fs.readdirSync(path.join(dir, "ordenes"));
  assert.equal(archivos.length, 1);
  assert.ok(archivos[0].endsWith(".json"));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "ordenes", archivos[0]), "utf8")), { orden: "guardar_replay", fecha: 5, origen: "vants-pc" });
});

test("eventos: solo los nuevos y tolera líneas rotas", () => {
  const { dir } = tmp();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "eventos.jsonl"), '{"tipo":"inicio","fecha":10}\n{roto\n{"tipo":"clip_guardado","fecha":20,"nombre":"a.mp4"}\n');
  assert.deepEqual(puente.leerEventos(10, dir).map((e: any) => e.tipo), ["clip_guardado"]);
});

test("lista los clips del Clipper (Instant Replay, 9:16 y montajes) dentro de su carpeta", () => {
  const { base, env } = tmp();
  const raiz = path.join(base, "VANTSGAMES", "VANTS-Clipper");
  for (const [sub, nombre] of [["clips_instant_replay", "ir.mp4"], ["clips_verticales", "v.mp4"], ["clips_editados", "m.mp4"], ["clips_instant_replay", "nota.txt"]]) {
    fs.mkdirSync(path.join(raiz, sub), { recursive: true });
    fs.writeFileSync(path.join(raiz, sub, nombre), "x");
  }
  const fuera = path.join(base, "otra");
  fs.mkdirSync(fuera);
  fs.writeFileSync(path.join(fuera, "ajeno.mp4"), "x");
  const clips = puente.listarClipsClipper({ carpetas: { replay: fuera } }, env);
  assert.deepEqual(clips.map((c: any) => c.tipo).sort(), ["instant-replay", "montaje", "vertical"]);
  assert.ok(!clips.some((c: any) => c.nombre === "ajeno.mp4"), "no expone archivos fuera de la instalación del Clipper");
});

test("no lista vídeos a medias (.tmp_ de FFmpeg) ni archivos vacíos", () => {
  const { base, env } = tmp();
  const dir = path.join(base, "VANTSGAMES", "VANTS-Clipper", "clips_verticales");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "listo_9x16.mp4"), "x");
  fs.writeFileSync(path.join(dir, ".tmp_escribiendo_9x16.mp4"), "x");
  fs.writeFileSync(path.join(dir, "vacio.mp4"), "");
  assert.deepEqual(puente.listarClipsClipper(null, env).map((c: any) => c.nombre), ["listo_9x16.mp4"]);
});

test("preferencias: valores por defecto y solo campos válidos", () => {
  const { base } = tmp();
  const f = path.join(base, "prefs.json");
  assert.deepEqual(puente.leerPrefs(f), puente.PREFS_POR_DEFECTO);
  const n = puente.guardarPrefs(f, { autoIniciar: true, modo: "valorant", raro: 1, detenerAlSalir: "si" });
  assert.deepEqual(n, { ...puente.PREFS_POR_DEFECTO, autoIniciar: true, modo: "valorant" });
});

test("el vigilante entrega eventos nuevos a la interfaz", async () => {
  const { dir } = tmp();
  const recibidos: any[] = [];
  const parar = puente.vigilarEventos((ev: any) => recibidos.push(ev), { dir, intervaloMs: 50, desde: 0 });
  fs.writeFileSync(path.join(dir, "eventos.jsonl"), '{"tipo":"clip_guardado","fecha":99,"nombre":"z.mp4"}\n');
  await new Promise((r) => setTimeout(r, 200));
  parar();
  assert.equal(recibidos.length, 1);
  assert.equal(recibidos[0].nombre, "z.mp4");
});
