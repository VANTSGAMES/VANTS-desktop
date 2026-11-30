import { useCallback, useEffect, useState } from "react";

interface ClipperState {
  installed: boolean;
  running: boolean;
  medalLocalActive: boolean;
  exePath: string | null;
}

export function VantsClipperPanel({ onToast }: { onToast: (msg: string) => void }) {
  const desktop = typeof window !== "undefined" ? window.banterDesktop : undefined;
  const [status, setStatus] = useState<ClipperState | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!desktop?.clipperStatus) return;
    try {
      const s = await desktop.clipperStatus();
      setStatus(s);
    } catch {
      /* fuera de Electron */
    }
  }, [desktop]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!desktop?.clipperStatus) return null;

  const handleLaunch = async (mode: "instant-replay" | "valorant" | "chequeo" | "open") => {
    if (!desktop.clipperLaunch) return;
    setBusy(true);
    try {
      const res = await desktop.clipperLaunch(mode);
      if (res.ok) {
        onToast(
          mode === "instant-replay"
            ? "VANTS Clipper activo: pulsa F8 para guardar tu Instant Replay."
            : mode === "valorant"
              ? "Abriendo VALORANT + VANTS Clipper (F8)."
              : "Ejecutando chequeo GPU, Medal y SoundCloud.",
        );
      } else {
        onToast(`No se pudo iniciar VANTS Clipper (${res.error || "error"}).`);
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleInstall = async () => {
    if (!desktop.clipperInstall) return;
    setBusy(true);
    onToast("Descargando e instalando VANTS Clipper desde feispla/Vants-Releases...");
    try {
      const res = await desktop.clipperInstall();
      if (res.ok) {
        onToast(`VANTS Clipper ${res.version || ""} instalado dentro del Launcher.`);
      } else {
        onToast(`Error instalando VANTS Clipper (${res.error || "reintenta"}).`);
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    if (!desktop.clipperStop) return;
    setBusy(true);
    try {
      await desktop.clipperStop();
      onToast("VANTS Clipper detenido.");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      style={{
        background: "linear-gradient(135deg, rgba(220,38,38,0.12), rgba(20,20,23,0.95))",
        border: "1px solid rgba(239,68,68,0.32)",
        borderRadius: 14,
        padding: "14px 16px",
        marginBottom: 14,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 15, color: "#fff" }}>VANTS Clipper Integrado</strong>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 999,
              background: status?.installed ? "rgba(16,185,129,0.18)" : "rgba(245,158,11,0.18)",
              color: status?.installed ? "#34d399" : "#fbbf24",
            }}
          >
            {status?.running ? "EN EJECUCIÓN" : status?.installed ? "INSTALADO" : "LISTO PARA INSTALAR"}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "2px 8px",
              borderRadius: 999,
              background: status?.medalLocalActive ? "rgba(16,185,129,0.15)" : "rgba(161,161,170,0.12)",
              color: status?.medalLocalActive ? "#34d399" : "#a1a1aa",
            }}
          >
            Medal API (12665): {status?.medalLocalActive ? "ON" : "Esperando"}
          </span>
        </div>
        <span style={{ fontSize: 12, color: "#a1a1aa" }}>
          Instant Replay (F8 en GPU) · Medal Auto-Clipping · SoundCloud DMCA-safe · Montaje VALORANT 9:16
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {status?.installed ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLaunch("instant-replay")}
              style={{
                background: "#dc2626",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "8px 12px",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ▶ Instant Replay (F8)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLaunch("valorant")}
              style={{
                background: "#27272a",
                color: "#fff",
                border: "1px solid #3f3f46",
                borderRadius: 8,
                padding: "8px 12px",
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              ⚡ VALORANT + Clipper
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLaunch("chequeo")}
              style={{
                background: "transparent",
                color: "#d4d4d8",
                border: "1px solid #3f3f46",
                borderRadius: 8,
                padding: "8px 10px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Chequeo GPU/Medal
            </button>
            {status.running && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleStop()}
                style={{
                  background: "transparent",
                  color: "#f87171",
                  border: "1px solid rgba(248,113,113,0.4)",
                  borderRadius: 8,
                  padding: "8px 10px",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Detener
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleInstall()}
            style={{
              background: "#dc2626",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "9px 14px",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            {busy ? "Instalando VANTS Clipper..." : "⬇ Instalar VANTS Clipper (1 clic)"}
          </button>
        )}
      </div>
    </section>
  );
}
