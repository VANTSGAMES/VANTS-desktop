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

/** Iconos de las sugerencias rápidas del diseño «VANTS AI» de vants.cc (Google Flow). */
const IcoTrofeo = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3zm-1 4v1a2 2 0 0 0 2 2V7zm12 0v3a2 2 0 0 0 2-2V7z" />
  </svg>
);
const IcoBarras = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="3" y="11" width="4.5" height="10" rx="1" />
    <rect x="9.75" y="4" width="4.5" height="17" rx="1" />
    <rect x="16.5" y="8" width="4.5" height="13" rx="1" />
  </svg>
);
const IcoGente = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="7" r="4" /><path d="M1 21a8 8 0 0 1 16 0z" /><circle cx="17.5" cy="8" r="3" /><path d="M17 13.1A6.5 6.5 0 0 1 23 19.5V21h-4.2a9.6 9.6 0 0 0-3-7.4 6.6 6.6 0 0 1 1.2-.5z" />
  </svg>
);
const IcoAyuda = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="currentColor" />
    <path d="M9.2 9.3a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="18" r="1.3" fill="#fff" />
  </svg>
);

const SUGERENCIAS_WEB = [
  { texto: "Crear torneo", pregunta: "¿Cómo creo un torneo en VANTS?", Icono: IcoTrofeo },
  { texto: "Analizar estadísticas", pregunta: "¿Cómo analizo mis estadísticas y mi rango?", Icono: IcoBarras },
  { texto: "Gestionar comunidad", pregunta: "¿Cómo gestiono mi equipo y mi comunidad?", Icono: IcoGente },
  { texto: "Ayuda", pregunta: "Necesito ayuda con VANTS", Icono: IcoAyuda },
];

export function VantsIA({
  token,
  contexto,
  ejecutar,
  pregunta,
}: {
  token: string | null;
  contexto: () => string | Promise<string>;
  ejecutar: (orden: OrdenIA) => Promise<string>;
  /** Pregunta que llega desde otra parte del launcher (Inicio); `n` cambia en cada envío. */
  pregunta?: { texto: string; n: number } | null;
}) {
  const [lineas, setLineas] = useState<Linea[]>(cargar);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const atendida = useRef<number | null>(null);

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

  // Pregunta enviada desde el Panel del Inicio: se manda una sola vez.
  useEffect(() => {
    if (!pregunta || atendida.current === pregunta.n) return;
    atendida.current = pregunta.n;
    void enviar(pregunta.texto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pregunta?.n]);

  return (
    <div className="ia-page vai-pagina" data-testid="vants-ia">
      <section className="vai" aria-label="VANTS AI">
        <div className="vai-head">
          <img src="./img/vants-ai-logo.webp" alt="" className="vai-logo" width={40} height={36} aria-hidden="true" />
          <div className="vai-head-txt">
            <div className="vai-title">VANTS AI</div>
            <div className="vai-sub">Tu asistente inteligente · también controla VANTS PC</div>
          </div>
          {lineas.length > 0 && (
            <button type="button" className="vai-icon" title="Nueva conversación" aria-label="Reiniciar conversación" onClick={() => setLineas([])}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
            </button>
          )}
        </div>

        <div className="vai-body" role="log" aria-live="polite">
          <div className="vai-fila">
            <img src="./img/vants-ai-robot.webp" alt="" className="vai-robot" width={58} height={65} aria-hidden="true" />
            <div className="vai-burbuja">
              ¡Hola! 👋
              <br />
              ¿En qué puedo ayudarte?{token ? "" : " Inicia sesión en Perfil para respuestas personalizadas."}
              <div className="vai-pista">También puedo darle órdenes a VANTS PC: «saca clip», «abre VALORANT», «sube mi último clip a YouTube», «ve al ranking».</div>
            </div>
          </div>
          {lineas.map((l, i) =>
            l.rol === "user" ? (
              <div key={i} className="vai-fila vai-fila-yo">
                <div className="vai-burbuja vai-burbuja-yo">{l.texto}</div>
              </div>
            ) : (
              <div key={i} className="vai-fila">
                <img src="./img/vants-ai-robot.webp" alt="" className="vai-robot" width={58} height={65} aria-hidden="true" />
                <div className={`vai-burbuja ${l.accion ? "vai-accion" : ""}`}>
                  {l.accion && <span className="vai-autor">⚡ VANTS PC</span>}
                  {l.texto}
                </div>
              </div>
            ),
          )}
          {pensando && (
            <div className="vai-fila">
              <img src="./img/vants-ai-robot.webp" alt="" className="vai-robot" width={58} height={65} aria-hidden="true" />
              <div className="vai-burbuja vai-pensando"><span /><span /><span /></div>
            </div>
          )}
          <div ref={fin} />
        </div>

        <form className="vai-form" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
          <svg className="vai-rayo" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9z" /></svg>
          <input
            className="vai-input"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="¿Qué necesitas hacer?"
            maxLength={600}
            aria-label="Mensaje para VANTS AI"
            disabled={pensando}
          />
          <button type="submit" className="vai-enviar" disabled={pensando || !texto.trim()} aria-label="Enviar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.7 3.3 21 12 3.7 20.7 6.5 12z" /><path d="M6.5 12H13" /></svg>
          </button>
        </form>

        <div className="vai-sugs">
          <div className="vai-sugs-t">Sugerencias rápidas:</div>
          <div className="vai-chips">
            {SUGERENCIAS_WEB.map(({ texto: t, pregunta: q, Icono }) => (
              <button key={t} type="button" className="vai-chip" disabled={pensando} onClick={() => void enviar(q)}>
                <Icono /> {t}
              </button>
            ))}
          </div>
          <div className="vai-sugs-t vai-sugs-pc">Órdenes para VANTS PC:</div>
          <div className="vai-chips">
            {SUGERENCIAS_IA.map((s) => (
              <button key={s} type="button" className="vai-chip vai-chip-pc" disabled={pensando} onClick={() => void enviar(s)}>{s}</button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
