import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import {
  DATOS_PC,
  docDeRuta,
  LEGAL_URLS,
  LEGAL_VERSION,
  legalAceptado,
  leerAceptacion,
  registrarAceptacion,
} from "../apps/web/src/lib/legal.ts";
import { interpretarOrden } from "../apps/web/src/lib/iaLauncher.ts";

const require = createRequire(import.meta.url);
const core = require("../apps/desktop/launcherCore.js");
const aqui = path.dirname(fileURLToPath(import.meta.url));

function almacenMemoria(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
}

test("sin aceptación previa hay que aceptar los textos", () => {
  const a = almacenMemoria();
  assert.equal(leerAceptacion(a), null);
  assert.equal(legalAceptado(a), false);
});

test("registrar la aceptación guarda versión y fecha", () => {
  const a = almacenMemoria();
  const r = registrarAceptacion(a, new Date("2026-12-09T10:00:00Z"));
  assert.deepEqual(r, { version: LEGAL_VERSION, fecha: "2026-12-09T10:00:00.000Z" });
  assert.equal(legalAceptado(a), true);
});

test("una versión nueva de los textos vuelve a pedir la aceptación", () => {
  const a = almacenMemoria();
  registrarAceptacion(a, new Date(), "2026-10-18");
  assert.equal(legalAceptado(a), false);
  registrarAceptacion(a, new Date(), "2026-01-01");
  assert.equal(legalAceptado(a), false);
  assert.equal(legalAceptado(a, "2026-01-01"), true);
});

test("datos corruptos o un almacén que falla no rompen el arranque", () => {
  assert.equal(legalAceptado(almacenMemoria({ "vants.legal.aceptado.v1": "{no-json" })), false);
  assert.equal(legalAceptado(almacenMemoria({ "vants.legal.aceptado.v1": '{"version":1}' })), false);
  const roto = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("lleno"); } };
  assert.equal(legalAceptado(roto), false);
  assert.doesNotThrow(() => registrarAceptacion(roto));
});

test("los textos legales del launcher son los de vants.cc y enlazan a la web", () => {
  const dir = path.join(aqui, "../apps/web/src/content");
  const terminos = fs.readFileSync(path.join(dir, "terminos.html"), "utf8");
  const privacidad = fs.readFileSync(path.join(dir, "privacidad.html"), "utf8");
  const eula = fs.readFileSync(path.join(dir, "eula.html"), "utf8");
  assert.match(terminos, /ACEPTACIÓN Y ENTIDAD OPERADORA/);
  assert.match(privacidad, /VANTS PC EN TU EQUIPO \(HARDWARE Y SOFTWARE\)/);
  assert.match(eula, /CONCESIÓN DE LICENCIA/);
  assert.deepEqual(LEGAL_URLS, {
    terminos: "https://vants.cc/terminos",
    privacidad: "https://vants.cc/privacidad",
    eula: "https://vants.cc/eula",
  });
});

test("los enlaces internos de los textos abren el documento dentro del launcher", () => {
  assert.equal(docDeRuta("/terminos"), "terminos");
  assert.equal(docDeRuta("/eula"), "eula");
  assert.equal(docDeRuta("https://vants.cc/privacidad/"), "privacidad");
  assert.equal(docDeRuta("/privacidad#cookies"), "privacidad");
  assert.equal(docDeRuta("/perfil"), null);
  assert.equal(docDeRuta("mailto:soporte@vants.cc"), null);
  assert.equal(docDeRuta("https://evil.example/terminos"), null);
});

test("el aviso de VANTS PC cubre hardware y software del equipo", () => {
  const ids = DATOS_PC.map((p) => p.id);
  for (const id of ["hwid", "antitrampas", "clips", "voz", "clipper", "actualizaciones"]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of DATOS_PC) assert.ok(p.titulo && p.lee && p.sale && p.control, p.id);
});

test("los textos dicen que VANTS Shield solo envía datos durante el check-in de un torneo", () => {
  const privacidad = fs.readFileSync(path.join(aqui, "../apps/web/src/content/privacidad.html"), "utf8");
  assert.match(privacidad, /Fuera de un torneo, VANTS Shield no envía nada/);
  for (const id of ["hwid", "antitrampas"]) {
    const p = DATOS_PC.find((x) => x.id === id)!;
    assert.match(p.control, /check-in de (un )?torneo/, id);
  }
});

test("la pestaña legal se abre por voz/IA y por enlace vants://legal", () => {
  assert.deepEqual(interpretarOrden("muéstrame los términos"), { accion: "tab", tab: "legal" });
  assert.deepEqual(interpretarOrden("abre la privacidad"), { accion: "tab", tab: "legal" });
  assert.deepEqual(core.parseDeepLink("vants://legal"), { kind: "tab", tab: "legal" });
});
