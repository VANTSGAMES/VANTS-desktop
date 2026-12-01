import test from "node:test";
import assert from "node:assert/strict";
import { interpretarOrden, contextoLauncher, SUGERENCIAS_IA } from "../apps/web/src/lib/iaLauncher.ts";

test("órdenes de clip, subida y voz", () => {
  assert.deepEqual(interpretarOrden("Saca clip"), { accion: "clip" });
  assert.deepEqual(interpretarOrden("¡saca un clip!"), { accion: "clip" });
  assert.deepEqual(interpretarOrden("guarda el clip"), { accion: "clip" });
  assert.deepEqual(interpretarOrden("Sube mi último clip a YouTube"), { accion: "subir", youtube: true });
  assert.deepEqual(interpretarOrden("sube mi ultimo clip"), { accion: "subir", youtube: false });
  assert.deepEqual(interpretarOrden("activa la voz"), { accion: "voz", activar: true });
  assert.deepEqual(interpretarOrden("apaga el comando de voz"), { accion: "voz", activar: false });
});

test("abrir juegos y navegar por el launcher", () => {
  assert.deepEqual(interpretarOrden("Abre VALORANT"), { accion: "juego", id: "valorant", nombre: "VALORANT" });
  assert.deepEqual(interpretarOrden("quiero jugar al Counter-Strike 2"), { accion: "juego", id: "cs2", nombre: "Counter-Strike 2" });
  assert.deepEqual(interpretarOrden("lanza fortnite"), { accion: "juego", id: "fortnite", nombre: "Fortnite" });
  assert.deepEqual(interpretarOrden("Ve al ranking"), { accion: "tab", tab: "ranking" });
  assert.deepEqual(interpretarOrden("muéstrame mis insignias"), { accion: "tab", tab: "perfil" });
  assert.deepEqual(interpretarOrden("abre la sección de planes"), { accion: "tab", tab: "planes" });
  assert.deepEqual(interpretarOrden("Verifica el Shield"), { accion: "shield" });
  assert.deepEqual(interpretarOrden("busca mis clips"), { accion: "escanear" });
});

test("las preguntas van a la IA, no se ejecutan", () => {
  assert.equal(interpretarOrden("¿Cómo subo de rango en VANTS?"), null);
  assert.equal(interpretarOrden("Dame consejos para mejorar mi aim"), null);
  assert.equal(interpretarOrden("¿qué es un clip?"), null);
  assert.equal(interpretarOrden("abre tu corazón"), null);
  assert.equal(interpretarOrden(""), null);
  assert.equal(interpretarOrden("saca clip ".repeat(30)), null);
});

test("contexto del launcher corto y sin datos sensibles", () => {
  const c = contextoLauncher({ tab: "clips", sesion: true, rango: "Oro", xp: 1800, clipsLocales: 12, clipperActivo: true, vozActiva: true, subidaAuto: false, shield: "OK" });
  assert.match(c, /^\[VANTS PC/);
  assert.match(c, /rango Oro \(1800 XP\)/);
  assert.ok(c.length <= 300);
  assert.doesNotMatch(c, /@|token|Bearer/i);
  assert.ok(SUGERENCIAS_IA.length >= 6);
});
