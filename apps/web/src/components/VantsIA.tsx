import { useEffect, useRef, useState } from "react";
import { preguntarIA, type MensajeIA } from "../lib/vantsApi";
import { interpretarOrden, SUGERENCIAS_IA, type OrdenIA } from "../lib/iaLauncher";

/**
 * VANTS IA dentro del launcher: chat con el asistente de vants.cc (Gemini en int.vants.cc)
 * que además ejecuta órdenes en VANTS PC sin salir del escritorio.
 */
type Linea = MensajeIA & { accion?: boolean };
const CLAVE = "vants.ia.chat.v1";

const ERRORES: Record<string, string> = {
  demasiadas_consultas_ai: "Has hecho muchas preguntas seguidas. Espera un minuto y vuelve a intentarlo.",
  gemini_no_configurado: "La IA no está disponible ahora mismo.",
  ai_no_disponible: "La IA no está disponible ahora mismo. Inténtalo en un momento.",
  red_no_disponible: "Sin conexión con VANTS. Revisa tu internet.",
  appcheck_requerido: "La IA necesita verificación de la app; inténtalo desde vants.cc.",
};

function cargar(): Linea[] {
  try {
    const d = JSON.parse(window.localStorage.getItem(CLAVE) || "[]");
    return Array.isArray(d) ? d.filter((x) => x && (x.rol === "user" || x.rol === "model") && typeof x.texto === "string").slice(-30) : [];
  } catch {
    return [];
  }
}

export function VantsIA({
  token,
  contexto,
  ejecutar,
}: {
  token: string | null;
  contexto: () => string | Promise<string>;
  ejecutar: (orden: OrdenIA) => Promise<string>;
}) {
  const [lineas, setLineas] = useState<Linea[]>(cargar);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { window.localStorage.setItem(CLAVE, JSON.stringify(lineas.slice(-30))); } catch { /* sin almacenamiento */ }
    fin.current?.scrollIntoView({ block: "end" });
  }, [lineas]);

  const enviar = async (entrada: string) => {
    const msg = entrada.trim();
    if (!msg || pensando) return;
    setTexto("");
    const historial = lineas.filter((l) => !l.accion);
    setLineas((l) => [...l, { rol: "user", texto: msg }]);
    const orden = interpretarOrden(msg);
    setPensando(true);
    try {
      if (orden) {
        const r = await ejecutar(orden);
        setLineas((l) => [...l, { rol: "model", texto: r, accion: true }]);
      } else {
        const ctx = await Promise.resolve(contexto()).catch(() => "");
        const r = await preguntarIA(token, `${ctx}\n${msg}`, historial, "/launcher");
        setLineas((l) => [...l, { rol: "model", texto: r.ok ? r.respuesta! : ERRORES[r.error || ""] || "No pude responder ahora mismo." }]);
      }
    } finally {
      setPensando(false);
    }
  };

  return (
    <div className="ia-page" data-testid="vants-ia">
      <section className="ia-hero">
        <img src="./brand/vants-mark.png" alt="" className="ia-hero-mark" />
        <div>
          <div className="eyebrow">VANTS IA</div>
          <h1>Tu copiloto competitivo</h1>
          <p>Pregunta lo que quieras o dale órdenes: «saca clip», «abre VALORANT», «sube mi último clip a YouTube», «ve al ranking».</p>
        </div>
      </section>

      <div className="ia-chat" role="log" aria-live="polite">
        {lineas.length === 0 && (
          <div className="ia-vacio">
            Hola{token ? "" : " (inicia sesión en Perfil para respuestas personalizadas)"}. Soy VANTS IA: conozco tus torneos, rangos, planes, clips y el launcher.
          </div>
        )}
        {lineas.map((l, i) => (
          <div key={i} className={`ia-msg ${l.rol === "user" ? "yo" : "ia"} ${l.accion ? "accion" : ""}`}>
            {l.rol === "model" && <span className="ia-autor">{l.accion ? "⚡ VANTS PC" : "VANTS IA"}</span>}
            <div className="ia-texto">{l.texto}</div>
          </div>
        ))}
        {pensando && <div className="ia-msg ia"><span className="ia-autor">VANTS IA</span><div className="ia-texto ia-puntos"><i /><i /><i /></div></div>}
        <div ref={fin} />
      </div>

      <div className="ia-sugerencias">
        {SUGERENCIAS_IA.map((s) => (
          <button key={s} type="button" className="ia-chip" disabled={pensando} onClick={() => void enviar(s)}>{s}</button>
        ))}
        {lineas.length > 0 && <button type="button" className="ia-chip ghost" onClick={() => setLineas([])}>Borrar chat</button>}
      </div>

      <form className="ia-form" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe una pregunta o una orden…" maxLength={600} aria-label="Mensaje para VANTS IA" />
        <button type="submit" disabled={pensando || !texto.trim()}>Enviar</button>
      </form>
    </div>
  );
}
