import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { ClipperClip, ClipperPrefs } from "@banter/core";

type ClipperStatus = Awaited<ReturnType<NonNullable<NonNullable<Window["banterDesktop"]>["clipperStatus"]>>>;

/**
 * VANTS Clipper dentro de VANTS PC.
 * Estado en vivo por el puente local (funciona aunque el Clipper se abriera por su cuenta),
 * "Guardar clip ahora", clips de Instant Replay / 9:16 / montajes y arranque conjunto.
 */
const btn = (fondo: string, color = "#fff", borde = "none"): CSSProperties => ({
  background: fondo, color, border: borde, borderRadius: 8, padding: "8px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer",
});
const chip = (ok: boolean): CSSProperties => ({
  fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
  background: ok ? "rgba(16,185,129,0.18)" : "rgba(161,161,170,0.12)", color: ok ? "#34d399" : "#a1a1aa",
});
const TIPO: Record<ClipperClip["tipo"], string> = { "instant-replay": "Instant Replay", vertical: "9:16", montaje: "Montaje", clipper: "Clipper" };

const mb = (b: number) => (b / 1_048_576).toFixed(1) + " MB";
const hace = (ms: number) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  return s < 60 ? "ahora" : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : new Date(ms).toLocaleDateString("es");
};

export function VantsClipperPanel({ onToast }: { onToast: (msg: string) => void }) {
  const desktop = typeof window !== "undefined" ? window.banterDesktop : undefined;
  const [status, setStatus] = useState<ClipperStatus | null>(null);
  const [clips, setClips] = useState<ClipperClip[]>([]);
  const [prefs, setPrefs] = useState<ClipperPrefs | null>(null);
  const [busy, setBusy] = useState(false);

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
    // Eventos en vivo del Clipper (clip guardado, inicio, cierre, órdenes).
    const off = desktop?.onClipperEvento?.((ev) => {
      if (ev.tipo === "clip_guardado") onToast(`Clip guardado: ${ev.nombre || "Instant Replay"}`);
      if (ev.tipo === "orden_fallida") onToast(`El Clipper no pudo ejecutar «${ev.orden}» (${ev.error || "error"}).`);
      void refresh();
    });
    return () => { clearInterval(t); if (off) off(); };
  }, [refresh, desktop, onToast]);

  if (!desktop?.clipperStatus) return null;

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } finally { setBusy(false); await refresh(); } };

  const lanzar = (mode: "instant-replay" | "valorant" | "chequeo") => run(async () => {
    const res = await desktop.clipperLaunch!(mode);
    if (!res.ok) return onToast(`No se pudo iniciar VANTS Clipper (${res.error || "error"}).`);
    onToast(res.yaEnMarcha ? "VANTS Clipper ya estaba en marcha." : mode === "valorant" ? "Abriendo VALORANT + VANTS Clipper." : mode === "chequeo" ? "Ejecutando chequeo de GPU, Medal y SoundCloud." : "VANTS Clipper activo: Instant Replay listo.");
  });
  const instalar = () => run(async () => {
    onToast("Descargando e instalando VANTS Clipper desde feispla/Vants-Releases…");
    const res = await desktop.clipperInstall!();
    onToast(res.ok ? `VANTS Clipper ${res.version || ""} instalado y conectado a VANTS PC.` : `Error instalando VANTS Clipper (${res.error || "reintenta"}).`);
  });
  const guardarAhora = () => run(async () => {
    const res = await desktop.clipperOrden!("guardar_replay");
    if (!res.ok) onToast(res.error === "clipper_no_conectado" ? "Abre VANTS Clipper con Instant Replay primero." : `No se pudo pedir el clip (${res.error}).`);
  });
  const detener = () => run(async () => { await desktop.clipperStop!(); onToast("VANTS Clipper detenido."); });
  const cambiarPref = async (c: Partial<ClipperPrefs>) => { if (desktop.clipperPrefs) setPrefs(await desktop.clipperPrefs(c)); };

  const verClip = async (ruta: string) => {
    const r = await desktop.openClipFile?.(ruta);
    if (r && !r.ok) onToast(r.error === "ruta_no_permitida" ? "Ese clip ya no existe o está fuera de las carpetas de VANTS." : `Windows no pudo abrir el clip (${r.error}). Instala un reproductor de vídeo o ábrelo desde «Carpeta».`);
  };

  const p = status?.puente;
  const hotkey = p?.instantReplay.hotkey || "F8";

  return (
    <section style={{ background: "linear-gradient(135deg, rgba(220,38,38,0.12), rgba(20,20,23,0.95))", border: "1px solid rgba(239,68,68,0.32)", borderRadius: 14, padding: "14px 16px", marginBottom: 14, display: "grid", gap: 12 }} data-testid="clipper-panel">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 15, color: "#fff" }}>VANTS Clipper</strong>
            <span style={chip(!!status?.installed)}>{status?.running ? "EN EJECUCIÓN" : status?.incluido ? `INCLUIDO${status.versionIncluida ? " · v" + status.versionIncluida : ""}` : status?.installed ? "INSTALADO" : "SIN INSTALAR"}</span>
            {status?.running && <span style={chip(!!p?.conectado)}>{p?.conectado ? `Conectado · v${p.version}` : "Arrancando…"}</span>}
            {p?.instantReplay.activo && <span style={chip(true)}>Instant Replay {hotkey} · {p.instantReplay.duracionSeg}s</span>}
            <span style={chip(!!status?.medalLocalActive)}>Medal {status?.medalLocalActive ? "ON" : "—"}</span>
          </div>
          <span style={{ fontSize: 12, color: "#a1a1aa" }}>
            {p?.ultimoClip ? <>Último clip: <b style={{ color: "#e4e4e7" }}>{p.ultimoClip.nombre}</b> · {hace(p.ultimoClip.fecha * 1000)}</> : "Instant Replay en GPU · Medal Auto-Clipping · Montajes VALORANT 9:16"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {!status?.installed ? (
            <button type="button" disabled={busy} onClick={() => void instalar()} style={btn("#dc2626")}>{busy ? "Instalando VANTS Clipper…" : "⬇ Instalar VANTS Clipper (1 clic)"}</button>
          ) : status.running ? (
            <>
              {p?.instantReplay.activo && <button type="button" disabled={busy} onClick={() => void guardarAhora()} style={btn("#dc2626")} data-testid="clipper-guardar">● Guardar clip ahora ({hotkey})</button>}
              <button type="button" disabled={busy} onClick={() => void detener()} style={btn("transparent", "#f87171", "1px solid rgba(248,113,113,0.4)")}>Detener</button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => void lanzar("instant-replay")} style={btn("#dc2626")}>▶ Instant Replay ({hotkey})</button>
              <button type="button" disabled={busy} onClick={() => void lanzar("valorant")} style={btn("#27272a", "#fff", "1px solid #3f3f46")}>⚡ VALORANT + Clipper</button>
              <button type="button" disabled={busy} onClick={() => void lanzar("chequeo")} style={btn("transparent", "#d4d4d8", "1px solid #3f3f46")}>Chequeo GPU/Medal</button>
            </>
          )}
        </div>
      </div>

      {status?.installed && prefs && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12, color: "#d4d4d8" }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={prefs.autoIniciar} onChange={(e) => void cambiarPref({ autoIniciar: e.target.checked })} /> Abrir el Clipper con VANTS PC</label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={prefs.detenerAlSalir} onChange={(e) => void cambiarPref({ detenerAlSalir: e.target.checked })} /> Cerrarlo al salir de VANTS PC</label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={prefs.notificarClips} onChange={(e) => void cambiarPref({ notificarClips: e.target.checked })} /> Avisarme de cada clip</label>
        </div>
      )}

      {clips.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#a1a1aa" }}>CLIPS DEL CLIPPER</span>
          {clips.slice(0, 6).map((c) => (
            <div key={c.ruta} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, padding: "6px 8px", borderRadius: 8, background: "rgba(255,255,255,0.03)" }}>
              <span style={chip(c.tipo === "instant-replay")}>{TIPO[c.tipo]}</span>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#e4e4e7" }}>{c.nombre}</span>
              <span style={{ color: "#71717a" }}>{mb(c.bytes)} · {hace(c.fecha)}</span>
              <button type="button" onClick={() => void verClip(c.ruta)} style={btn("transparent", "#e4e4e7", "1px solid #3f3f46")}>Ver</button>
              <button type="button" onClick={() => void desktop.revealClipFolder?.(c.ruta)} style={btn("transparent", "#a1a1aa", "1px solid #3f3f46")}>Carpeta</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
