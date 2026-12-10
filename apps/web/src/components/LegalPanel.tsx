import { useState, type MouseEvent } from "react";
import eulaHtml from "../content/eula.html?raw";
import privacidadHtml from "../content/privacidad.html?raw";
import terminosHtml from "../content/terminos.html?raw";
import {
  DATOS_PC,
  LEGAL_CONTACTO,
  LEGAL_FECHA_TEXTO,
  LEGAL_URLS,
  NO_HACE_PC,
  TITULO_DOC,
  docDeRuta,
  type DocLegal,
  type DocWeb,
} from "../lib/legal";
import { openInApp, openUrl } from "../lib/vantsApi";

const HTML: Record<DocWeb, string> = {
  terminos: terminosHtml,
  privacidad: privacidadHtml,
  eula: eulaHtml,
};

const ORDEN: DocLegal[] = ["terminos", "privacidad", "eula", "pc"];

interface LegalPanelProps {
  inicial?: DocLegal;
  /** Versión compacta para el aviso de primer arranque (altura limitada, sin cabecera). */
  compacto?: boolean;
}

/**
 * Términos de servicio y Política de privacidad de vants.cc dentro de VANTS PC,
 * más el aviso de qué hardware y software del equipo usa la app.
 */
export function LegalPanel({ inicial = "terminos", compacto = false }: LegalPanelProps) {
  const [doc, setDoc] = useState<DocLegal>(inicial);

  // Los textos de vants.cc enlazan con rutas de la web (/terminos, /privacidad, /eula) y mailto:.
  const alPulsarEnlace = (e: MouseEvent<HTMLElement>) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    e.preventDefault();
    const destino = a.dataset.externo ? null : docDeRuta(href);
    if (destino) setDoc(destino);
    else if (href.startsWith("mailto:") || href.startsWith("https://")) openUrl(href);
  };

  return (
    <div className={`legal-panel${compacto ? " compacto" : ""}`} data-testid="vants-legal-panel">
      <div className="legal-tabs" role="tablist" aria-label="Documentos legales">
        {ORDEN.map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={doc === d}
            className={`legal-tab${doc === d ? " active" : ""}`}
            onClick={() => setDoc(d)}
          >
            {TITULO_DOC[d]}
          </button>
        ))}
      </div>

      <div className="legal-body" onClick={alPulsarEnlace}>
        {doc !== "pc" ? (
          <>
            <div className="legal-meta">
              Última actualización: {LEGAL_FECHA_TEXTO} ·{" "}
              <a href={LEGAL_URLS[doc]} data-externo="1">Ver en vants.cc</a>
            </div>
            <article className="legal-doc" dangerouslySetInnerHTML={{ __html: HTML[doc] }} />
          </>
        ) : (
          <article className="legal-doc">
            <p>
              Resumen de la sección 05 de la <a href="/privacidad">Política de privacidad</a>: qué hardware y software de tu
              PC usa VANTS PC, qué se queda en tu equipo y qué se envía.
            </p>
            <div className="legal-pc-grid">
              {DATOS_PC.map((p) => (
                <section key={p.id} className="legal-pc-item">
                  <h3>{p.titulo}</h3>
                  <dl>
                    <dt>Qué lee</dt>
                    <dd>{p.lee}</dd>
                    <dt>Qué se envía</dt>
                    <dd>{p.sale}</dd>
                    <dt>Cuándo y cómo controlarlo</dt>
                    <dd>{p.control}</dd>
                  </dl>
                </section>
              ))}
            </div>
            <h2>Lo que VANTS PC no hace</h2>
            <ul>
              {NO_HACE_PC.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p>
              Para acceder a tus datos, corregirlos o borrarlos, escribe a{" "}
              <a href={`mailto:${LEGAL_CONTACTO}`}>{LEGAL_CONTACTO}</a>. Tus derechos se detallan en la{" "}
              <a href="/privacidad">Política de privacidad</a>.
            </p>
          </article>
        )}
      </div>

      {!compacto && (
        <div className="legal-actions">
          <button type="button" className="btn sm" onClick={() => openInApp(LEGAL_URLS.terminos)}>
            TÉRMINOS EN VANTS.CC
          </button>
          <button type="button" className="btn sm" onClick={() => openInApp(LEGAL_URLS.privacidad)}>
            PRIVACIDAD EN VANTS.CC
          </button>
          <button type="button" className="btn sm" onClick={() => openInApp(LEGAL_URLS.eula)}>
            EULA EN VANTS.CC
          </button>
        </div>
      )}
    </div>
  );
}

interface LegalConsentProps {
  onAceptar: () => void;
  onSalir?: () => void;
}

/** Aviso de primer arranque: hay que aceptar los Términos y la Privacidad vigentes para usar VANTS PC. */
export function LegalConsent({ onAceptar, onSalir }: LegalConsentProps) {
  return (
    <div className="legal-consent-backdrop" role="dialog" aria-modal="true" aria-labelledby="legal-consent-titulo" data-testid="vants-legal-consent">
      <div className="legal-consent-caja">
        <div className="legal-consent-head">
          <img src="./brand/vants-mark.png" alt="" className="fc-login-logo-sm" />
          <h2 id="legal-consent-titulo">Antes de empezar</h2>
          <p>
            Para usar VANTS PC debes aceptar los Términos de servicio, la Política de privacidad y la Licencia de software
            (EULA) de VANTS GAMES. Revisa también qué hardware y software de tu PC usa la app.
          </p>
        </div>
        <LegalPanel compacto />
        <div className="legal-consent-actions">
          {onSalir && (
            <button type="button" className="btn sm" onClick={onSalir}>
              SALIR
            </button>
          )}
          <button type="button" className="btn primary" onClick={onAceptar} data-testid="legal-consent-aceptar" autoFocus>
            ACEPTO Y CONTINÚO
          </button>
        </div>
      </div>
    </div>
  );
}
