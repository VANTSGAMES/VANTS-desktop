import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { ClipperClip, ClipperPrefs } from "@banter/core";
import { openInApp } from "../lib/vantsApi";

type ClipperStatus = Awaited<ReturnType<NonNullable<NonNullable<Window["banterDesktop"]>["clipperStatus"]>>>;

/**
 * VANTS Clipper dentro de VANTS PC (100 % independiente de Medal).
 * - Funciona nativamente en GPU (DXGI + NVENC/AMF/QSV) sin depender de Medal.
 * - Solo graba/dispara clips dentro del juego (con enfriamiento para evitar spam cada 10s).
 * - Soporta hotkey global (F8), comando de voz local «saca clip», y subida directa a YouTube y TikTok.
 * - Incluye guía «Cómo funciona VANTS Clipper» para todos los jugadores.
 */
const btn = (fondo: string, color = "#fff", borde = "none"): CSSProperties => ({
  background: fondo, color, border: borde, borderRadius: 8, padding: "8px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer",
});
const chip = (ok: boolean, tone: "ok" | "red" | "amber" | "muted" = ok ? "ok" : "muted"): CSSProperties => {
  const palette = {
    ok: { bg: "rgba(16,185,129,0.18)", fg: "#34d399" },
    red: { bg: "rgba(255,31,61,0.18)", fg: "#ff6b81" },
    amber: { bg: "rgba(245,192,68,0.16)", fg: "#f5c044" },
    muted: { bg: "rgba(161,161,170,0.12)", fg: "#a1a1aa" },
  }[tone];
  return {
    fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
    background: palette.bg, color: palette.fg,
  };
};
const TIPO: Record<ClipperClip["tipo"], string> = { "instant-replay": "Instant Replay", vertical: "9:16", montaje: "Montaje", clipper: "Clipper" };

const mb = (b: number) => (b / 1_048_576).toFixed(1) + " MB";
const hace = (ms: number) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  return s < 60 ? "ahora" : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : new Date(ms).toLocaleDateString("es");
};

const GUIA_CLIPPER = [
  {
    n: "01",
    t: "100% nativo sin Medal",
    d: "Usa su propio buffer circular en GPU (NVENC/AMF/QSV) sin inyectar DLLs: seguro con Vanguard, FACEIT AC, EAC y BattlEye.",
  },
  {
    n: "02",
    t: "Solo dentro del juego",
    d: "Detecta la ventana del juego activo (VALORANT, CS2, Fortnite, LoL, Warzone…) y no guarda clips al azar fuera de partida.",
  },
  {
    n: "03",
    t: "Tecla F8 o voz «saca clip»",
    d: "Cuando hagas una jugada destacada pulsa F8 o di «saca clip» / «guarda el clip» con tu micrófono (motor local Windows, sin ruido falso).",
  },
  {
    n: "04",
    t: "YouTube Shorts y TikTok",
    d: "Convierte automáticamente a vertical 9:16 y sube tus jugadas directo a YouTube Shorts y TikTok (en revisión final por TikTok).",
  },
];

export function VantsClipperPanel({ onToast }: { onToast: (msg: string) => void }) {
  const desktop = typeof window !== "undefined" ? window.banterDesktop : undefined;
  const vantsBridge = typeof window !== "undefined" ? window.vantsDesktop : undefined;
  const [status, setStatus] = useState<ClipperStatus | null>(null);
  const [clips, setClips] = useState<ClipperClip[]>([]);
  const [prefs, setPrefs] = useState<ClipperPrefs | null>(null);
  const [busy, setBusy] = useState(false);
  const [mostrarGuia, setMostrarGuia] = useState(true);
  const [subiendoRuta, setSubiendoRuta] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!desktop?.clipperStatus) return;
    try {
      const s = await desktop.clipperStatus();
      setStatus(s);
      if (s.prefs) setPrefs(s.prefs);
      if (desktop.clipperClips) setClips(await desktop.clipperClips());
    } catch { /* fuera de Electron */ }
  }, [desktop]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 10_000);
    const off = desktop?.onClipperEvento?.((ev) => {
      if (ev.tipo === "clip_guardado") onToast(`Clip guardado: ${ev.nombre || "Instant Replay"}`);
      if (ev.tipo === "orden_fallida") onToast(`El Clipper no pudo ejecutar «${ev.orden}» (${ev.error || "error"}).`);
      void refresh();
    });
    return () => { clearInterval(t); if (off) off(); };
  }, [refresh, desktop, onToast]);

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } finally { setBusy(false); await refresh(); } };

  const lanzar = (mode: "instant-replay" | "valorant" | "chequeo") => run(async () => {
    if (!desktop?.clipperLaunch) return;
    const res = await desktop.clipperLaunch(mode);
    if (!res.ok) return onToast(`No se pudo iniciar VANTS Clipper (${res.error || "error"}).`);
    onToast(
      res.yaEnMarcha
        ? "VANTS Clipper ya estaba en marcha."
        : mode === "valorant"
          ? "Abriendo VALORANT + VANTS Clipper (sin Medal)."
          : mode === "chequeo"
            ? "Ejecutando chequeo de GPU e Instant Replay."
            : "VANTS Clipper activo: F8 o di «saca clip» dentro del juego.",
    );
  });

  const instalar = () => run(async () => {
    if (!desktop?.clipperInstall) return;
    onToast("Descargando e instalando VANTS Clipper desde feispla/Vants-Releases…");
    const res = await desktop.clipperInstall();
    if (!res.ok && res.store) {
      onToast("En la versión de Microsoft Store el Clipper viene incluido: reinstala VANTS desde Microsoft Store.");
      return;
    }
    onToast(res.ok ?`VANTS Clipper ${res.version || ""} instalado y conectado a VANTS PC.` : `Error instalando VANTS Clipper (${res.error || "reintenta"}).`);
  });

  const guardarAhora = () => run(async () => {
    if (!desktop?.clipperOrden) return;
    const res = await desktop.clipperOrden("guardar_replay");
    if (!res.ok) onToast(res.error === "clipper_no_conectado" ? "Activa Instant Replay primero." : `No se pudo pedir el clip (${res.error}).`);
  });

  const detener = () => run(async () => {
    await desktop?.clipperStop?.();
    onToast("VANTS Clipper detenido.");
  });

  const cambiarPref = async (c: Partial<ClipperPrefs>) => {
    if (desktop?.clipperPrefs) setPrefs(await desktop.clipperPrefs(c));
  };

  const verClip = async (ruta: string) => {
    const r = await desktop?.openClipFile?.(ruta);
    if (r && !r.ok) onToast(r.error === "ruta_no_permitida" ? "Ese clip ya no existe o está fuera de las carpetas de VANTS." : `Windows no pudo abrir el clip (${r.error}).`);
  };

  const subirYoutube = async (ruta: string) => {
    if (!vantsBridge?.nubeSubir) {
      openInApp("https://vants.cc/clips");
      return;
    }
    setSubiendoRuta(ruta);
    try {
      const r = await vantsBridge.nubeSubir({ ruta, youtube: true });
      if (r.ok) {
        onToast(r.youtube ? `Clip publicado en YouTube Shorts: ${r.youtube}` : "Clip subido a VANTS Cloud.");
      } else {
        onToast(r.error === "sin_sesion" ? "Inicia sesión en VANTS para subir a YouTube." : `No se pudo subir a YouTube (${r.error || "revisa tu conexión de YouTube"}).`);
      }
    } finally {
      setSubiendoRuta(null);
    }
  };

  const p = status?.puente;
  const hotkey = p?.instantReplay.hotkey || "F8";

  return (
    <section
      style={{
        background: "linear-gradient(135deg, rgba(220,38,38,0.12), rgba(18,18,24,0.96))",
        border: "1px solid rgba(255,31,61,0.34)",
        borderRadius: 14,
        padding: "16px 18px",
        marginBottom: 16,
        display: "grid",
        gap: 14,
      }}
      data-testid="clipper-panel"
    >
      {/* Cabecera y botones principales */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "grid", gap: 5 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 16, color: "#fff", letterSpacing: "0.02em" }}>VANTS Clipper</strong>
            {desktop?.clipperStatus && (
              <span style={chip(!!status?.installed)}>
                {status?.running
                  ? "EN EJECUCIÓN"
                  : status?.incluido
                    ? `INCLUIDO${status.versionIncluida ? " · v" + status.versionIncluida : ""}`
                    : status?.installed
                      ? "INSTALADO"
                      : "SIN INSTALAR"}
              </span>
            )}
            <span style={chip(true, "ok")}>100% sin Medal</span>
            <span style={chip(true, "red")}>Solo dentro del juego</span>
            {p?.instantReplay.activo && <span style={chip(true)}>Instant Replay {hotkey} · {p.instantReplay.duracionSeg}s</span>}
          </div>
          <span style={{ fontSize: 12, color: "#a1a1aa" }}>
            {p?.ultimoClip ? (
              <>Último clip: <b style={{ color: "#e4e4e7" }}>{p.ultimoClip.nombre}</b> · {hace(p.ultimoClip.fecha * 1000)}</>
            ) : (
              "Captura tus momentos destacados en GPU con F8 o diciendo «saca clip» dentro del juego — sin necesidad de Medal."
            )}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setMostrarGuia((v) => !v)}
            style={btn("rgba(255,255,255,0.06)", "#e4e4e7", "1px solid rgba(255,255,255,0.12)")}
            data-testid="clipper-toggle-guia"
          >
            {mostrarGuia ? "Ocultar guía" : "¿Cómo funciona?"}
          </button>

          {desktop?.clipperStatus && (
            !status?.installed ? (
              <button type="button" disabled={busy} onClick={() => void instalar()} style={btn("#dc2626")}>
                {busy ? "Instalando VANTS Clipper…" : "Instalar VANTS Clipper"}
              </button>
            ) : status.running ? (
              <>
                {p?.instantReplay.activo && (
                  <button type="button" disabled={busy} onClick={() => void guardarAhora()} style={btn("#dc2626")} data-testid="clipper-guardar">
                    ● Guardar clip ahora ({hotkey})
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => void detener()} style={btn("transparent", "#f87171", "1px solid rgba(248,113,113,0.4)")}>
                  Detener
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={busy} onClick={() => void lanzar("instant-replay")} style={btn("#dc2626")}>
                  ▶ Activar Instant Replay ({hotkey})
                </button>
                <button type="button" disabled={busy} onClick={() => void lanzar("valorant")} style={btn("#27272a", "#fff", "1px solid #3f3f46")}>
                  VALORANT + Clipper
                </button>
                <button type="button" disabled={busy} onClick={() => void lanzar("chequeo")} style={btn("transparent", "#d4d4d8", "1px solid #3f3f46")}>
                  Chequeo GPU
                </button>
              </>
            )
          )}
        </div>
      </div>

      {/* Preferencias rápidas (incluye Voz «saca clip» solo en juego) */}
      {status?.installed && prefs && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12, color: "#d4d4d8", padding: "8px 10px", borderRadius: 9, background: "rgba(0,0,0,0.28)" }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={Boolean(prefs.vozActiva)} onChange={(e) => void cambiarPref({ vozActiva: e.target.checked })} />
            <span><strong>Voz «saca clip»</strong> (solo dentro del juego)</span>
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={prefs.autoIniciar} onChange={(e) => void cambiarPref({ autoIniciar: e.target.checked })} />
            <span>Abrir con VANTS PC</span>
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={prefs.detenerAlSalir} onChange={(e) => void cambiarPref({ detenerAlSalir: e.target.checked })} />
            <span>Cerrar al salir</span>
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={prefs.notificarClips} onChange={(e) => void cambiarPref({ notificarClips: e.target.checked })} />
            <span>Avisarme al guardar</span>
          </label>
        </div>
      )}

      {/* Bloque de Publicación Directa: YouTube Shorts + TikTok */}
      <div
        style={{
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        }}
        data-testid="clipper-redes"
      >
        <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "grid", gap: 3 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <strong style={{ fontSize: 13, color: "#fff" }}>YouTube Shorts</strong>
              <span style={chip(true, "ok")}>ACTIVO</span>
            </div>
            <span style={{ fontSize: 11.5, color: "#9ca3af" }}>
              Sube tus clips 9:16 directo a tu canal de YouTube desde VANTS.
            </span>
          </div>
          <button
            type="button"
            style={btn("#dc2626")}
            onClick={() => openInApp("https://vants.cc/perfil/ajustes")}
          >
            Conectar →
          </button>
        </div>

        <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "grid", gap: 3 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <strong style={{ fontSize: 13, color: "#fff" }}>TikTok</strong>
              <span style={chip(false, "amber")}>EN REVISIÓN</span>
            </div>
            <span style={{ fontSize: 11.5, color: "#9ca3af" }}>
              Integración lista (Content Posting API). Se activará al aprobar TikTok Developers.
            </span>
          </div>
          <button
            type="button"
            style={btn("rgba(255,255,255,0.07)", "#e4e4e7", "1px solid rgba(255,255,255,0.14)")}
            onClick={() => onToast("La app VANTS Clipper está en revisión oficial de TikTok Developers (sin errores). Se habilitará al aprobarse.")}
          >
            Estado
          </button>
        </div>
      </div>

      {/* Guía: ¿Cómo funciona VANTS Clipper? */}
      {mostrarGuia && (
        <div style={{ display: "grid", gap: 10, padding: "12px 14px", borderRadius: 10, background: "rgba(10,10,15,0.68)", border: "1px solid rgba(255,255,255,0.07)" }} data-testid="clipper-guia">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <strong style={{ fontSize: 12.5, letterSpacing: "0.08em", color: "#fff", textTransform: "uppercase" }}>
              ¿Cómo funciona VANTS Clipper?
            </strong>
            <span style={{ fontSize: 11, color: "#a1a1aa" }}>Frases de voz: «saca clip» · «guarda el clip» · «vants clip»</span>
          </div>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            {GUIA_CLIPPER.map((g) => (
              <div key={g.n} style={{ padding: "10px 12px", borderRadius: 9, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", display: "grid", gap: 4 }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, color: "#ff2946" }}>{g.n}</span>
                <strong style={{ fontSize: 12.5, color: "#fff" }}>{g.t}</strong>
                <span style={{ fontSize: 11.5, color: "#9ca3af", lineHeight: 1.4 }}>{g.d}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clips recientes del Clipper */}
      {clips.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#a1a1aa" }}>CLIPS RECIENTES DEL CLIPPER</span>
          {clips.slice(0, 6).map((c) => (
            <div key={c.ruta} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, padding: "7px 10px", borderRadius: 8, background: "rgba(255,255,255,0.03)", flexWrap: "wrap" }}>
              <span style={chip(c.tipo === "instant-replay")}>{TIPO[c.tipo]}</span>
              <span style={{ flex: 1, minWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#e4e4e7" }}>{c.nombre}</span>
              <span style={{ color: "#71717a" }}>{mb(c.bytes)} · {hace(c.fecha)}</span>
              <button type="button" onClick={() => void verClip(c.ruta)} style={btn("transparent", "#e4e4e7", "1px solid #3f3f46")}>Ver</button>
              <button
                type="button"
                disabled={subiendoRuta === c.ruta}
                onClick={() => void subirYoutube(c.ruta)}
                style={btn("#dc2626")}
              >
                {subiendoRuta === c.ruta ? "Subiendo…" : "YouTube"}
              </button>
              <button
                type="button"
                onClick={() => onToast("TikTok está en revisión por TikTok Developers; el clip ya está listo para subir en cuanto lo aprueben.")}
                style={btn("rgba(255,255,255,0.07)", "#e4e4e7", "1px solid rgba(255,255,255,0.14)")}
              >
                TikTok
              </button>
              <button type="button" onClick={() => void desktop?.revealClipFolder?.(c.ruta)} style={btn("transparent", "#a1a1aa", "1px solid #3f3f46")}>Carpeta</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
