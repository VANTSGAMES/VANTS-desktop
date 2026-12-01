import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parsearScQuery, estadoAntiCheats } = require("../apps/desktop/antiCheat.js");

const RUNNING = "SERVICE_NAME: vgc\r\n        TYPE               : 10  WIN32_OWN_PROCESS\r\n        STATE              : 4  RUNNING\r\n";
const STOPPED = "SERVICE_NAME: vgc\r\n        TYPE               : 10  WIN32_OWN_PROCESS\r\n        STATE              : 1  STOPPED\r\n";
const MISSING = "[SC] EnumQueryServicesStatus:OpenService FAILED 1060:\r\n\r\nThe specified service does not exist as an installed service.\r\n";

test("parsearScQuery: activo, detenido, no instalado y Windows en español", () => {
  assert.equal(parsearScQuery(RUNNING), "running");
  assert.equal(parsearScQuery(STOPPED), "stopped");
  assert.equal(parsearScQuery(MISSING, 1060), "missing");
  assert.equal(parsearScQuery("[SC] OpenService ERROR 1060:\r\nEl servicio especificado no existe como servicio instalado."), "missing");
  assert.equal(parsearScQuery("        ESTADO             : 4  RUNNING"), "running");
  assert.equal(parsearScQuery(""), "unknown");
});

test("estadoAntiCheats: Vanguard activo, FACEIT instalado, EAC por proceso y el resto sin instalar", async () => {
  const servicios: Record<string, string> = { vgc: "running", vgk: "running", FACEIT: "stopped" };
  const r = await estadoAntiCheats(new Set(["easyanticheat_eos.exe"]), async (n: string) => servicios[n] || "missing");
  const por = Object.fromEntries(r.map((a: any) => [a.id, a.estado]));
  assert.equal(por.vanguard, "activo");
  assert.equal(por.faceit, "instalado");
  assert.equal(por.eac, "activo");
  assert.equal(por.battleye, "no_instalado");
  assert.equal(por.eaac, "no_instalado");
  assert.deepEqual(r.find((a: any) => a.id === "vanguard").juegos, ["VALORANT", "League of Legends"]);
});

test("estadoAntiCheats: fuera de Windows queda como desconocido", async () => {
  const r = await estadoAntiCheats(new Set(), async () => "unknown");
  assert.ok(r.every((a: any) => a.estado === "desconocido"));
});
