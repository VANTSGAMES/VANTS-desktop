import { useEffect, useState } from "react";
import type { ClipperPrefs, VozEstado } from "@banter/core";
import { estadoYoutube, urlConectarYoutube, openUrl } from "../lib/vantsApi";

/**
 * Automatización de clips en VANTS PC:
 * voz «saca clip» (local), subida automática a clips.vants.cc y publicación en YouTube.
 */
const ERRORES_VOZ: Record<string, string> = {
  sin_reconocedor: "Windows no tiene un reconocedor de voz instalado (Configuración › Hora e idioma › Voz).",
  sin_motor_voz: "Este Windows no incluye el motor de voz.",
  sin_microfono: "No se encontró un micrófono predeterminado.",
  sin_powershell: "No se pudo iniciar PowerShell.",
  solo_windows: "El comando de voz solo está disponible en Windows.",
};

export function AutomatizacionPanel({ token, onToast }: { token: string | null; onToast: (m: string) => void }) {
  const desktop = typeof window !== "undefined" ? window.banterDesktop : undefined;
  const [prefs, setPrefs] = useState<ClipperPrefs | null>(null);
  const [voz, setVoz] = useState<VozEstado | null>(null);
  const [yt, setYt] = useState<{ conectado: boolean; canal: string | null; subidasHoy: number; limite: number } | null>(null);

  useEffect(() => {
    if (!desktop?.clipperPrefs) return;
    void desktop.clipperPrefs().then(setPrefs).catch(() => {});
    void desktop.vozEstado?.().then(setVoz).catch(() => {});
    const off = desktop.onVozEstado?.(setVoz);
    return () => { if (off) off(); };
  }, [desktop]);

  useEffect(() => {
    if (!token) { setYt(null); return; }
    void estadoYoutube(token).then(setYt);
  }, [token]);

  if (!desktop?.clipperPrefs || !prefs) return null;

  const cambiar = async (c: Partial<ClipperPrefs>) => {
    const nuevas = await desktop.clipperPrefs!(c);
    setPrefs(nuevas);
    if (c.vozActiva === true) onToast("Voz activada: di «saca clip» durante la partida.");
    if (c.subidaAuto === true && !token) onToast("Inicia sesión en Perfil para subir tus clips a la nube.");
    if (c.youtubeAuto === true && yt && !yt.conectado) onToast("Conecta tu canal de YouTube para publicar automáticamente.");
  };

  const conectarYoutube = async () => {
    if (!token) return onToast("Inicia sesión en Perfil primero.");
    const url = await urlConectarYoutube(token);
    if (!url) return onToast("No se pudo iniciar la conexión con YouTube.");
    // Google no permite su inicio de sesión dentro de apps de escritorio: se abre una vez en el navegador.
    openUrl(url);
    onToast("Autoriza VANTS en Google y vuelve al launcher.");
  };

  const estadoVoz = !prefs.vozActiva
    ? "Apagado"
    : voz?.error
      ? ERRORES_VOZ[voz.error] || `Error: ${voz.error}`
      : voz?.escuchando
        ? `Escuchando (${voz.cultura || "es"}) · di «saca clip»`
        : "Iniciando micrófono…";

  return (
    <section className="auto-panel" data-testid="automatizacion-panel">
      <div className="auto-head">
        <div>
          <div className="eyebrow">AUTOMATIZACIÓN</div>
          <h3>Clips en piloto automático</h3>
        </div>
        <span className={`auto-pill ${prefs.subidaAuto && token ? "on" : ""}`}>{prefs.subidaAuto && token ? "NUBE ACTIVA" : "NUBE EN PAUSA"}</span>
      </div>
      <div className="auto-grid">
        <label className={`auto-item ${prefs.vozActiva ? "on" : ""}`}>
          <input type="checkbox" checked={!!prefs.vozActiva} onChange={(e) => void cambiar({ vozActiva: e.target.checked })} />
          <span className="auto-title">🎙 Voz «saca clip»</span>
          <span className="auto-desc">Guarda el Instant Replay en menos de 1 s. Reconocimiento local de Windows: tu audio no sale del PC.</span>
          <span className={`auto-estado ${voz?.escuchando ? "ok" : voz?.error ? "err" : ""}`}>{estadoVoz}</span>
        </label>
        <label className={`auto-item ${prefs.subidaAuto ? "on" : ""}`}>
          <input type="checkbox" checked={!!prefs.subidaAuto} onChange={(e) => void cambiar({ subidaAuto: e.target.checked })} />
          <span className="auto-title">☁ Subida automática</span>
          <span className="auto-desc">Cada clip nuevo se sube a clips.vants.cc y aparece en «Mis clips» de vants.cc (hasta 95 MB).</span>
          <span className="auto-estado">
            <label className="auto-sub" onClick={(e) => e.stopPropagation()}>
              <input type="checkbox" checked={prefs.clipsPublicos !== false} onChange={(e) => void cambiar({ clipsPublicos: e.target.checked })} /> Visibles en la comunidad
            </label>
          </span>
        </label>
        <label className={`auto-item ${prefs.youtubeAuto ? "on" : ""}`}>
          <input type="checkbox" checked={!!prefs.youtubeAuto} onChange={(e) => void cambiar({ youtubeAuto: e.target.checked, ...(e.target.checked ? { subidaAuto: true } : {}) })} />
          <span className="auto-title">▶ Publicar en YouTube</span>
          <span className="auto-desc">Tras subirlo, se publica en tu canal (usa créditos VANTS).</span>
          <span className="auto-estado" onClick={(e) => e.preventDefault()}>
            {yt?.conectado ? (
              <>
                <b>{yt.canal || "Canal conectado"}</b> · {yt.subidasHoy}/{yt.limite} hoy ·{" "}
                <select value={prefs.youtubePrivacidad || "unlisted"} onChange={(e) => void cambiar({ youtubePrivacidad: e.target.value as ClipperPrefs["youtubePrivacidad"] })}>
                  <option value="unlisted">No listado</option>
                  <option value="public">Público</option>
                  <option value="private">Privado</option>
                </select>
              </>
            ) : (
              <button type="button" className="auto-btn" onClick={() => void conectarYoutube()}>Conectar YouTube</button>
            )}
          </span>
        </label>
      </div>
    </section>
  );
}
