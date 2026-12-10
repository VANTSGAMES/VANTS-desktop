import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { EmblemaRango } from "./EmblemaRango";
import { IconBroadcast, IconCrosshair, IconGamepad, IconTrophy, IconUsers } from "./CarbonIcons";
import { RANGOS, rangoDeXp } from "../lib/rangos";
import { openInApp, type TorneoDesktopItem } from "../lib/vantsApi";
import type { TabLauncher } from "../lib/iaLauncher";

/**
 * Inicio de VANTS PC: el mismo Panel VANTS que la portada de vants.cc con sesión
 * (vantsgames-web, client/src/pages/Home.tsx → Dashboard): saludo con el trofeo,
 * estadísticas globales, 4 tarjetas de acción, VANTS IA, rangos y torneos destacados.
 */

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Fecha de hoy en mayúsculas estilo "JUEVES, 10 DIC". */
function fechaHoy(): string {
  try {
    return new Date().toLocaleDateString("es-VE", { weekday: "long", day: "numeric", month: "short" }).toUpperCase();
  } catch {
    return "";
  }
}

/** 1234 → "1.2K"; 999 → "999". */
export function cifraCorta(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(n);
}

type Slide = { cta: string; texto: string; accion: () => void };

function HeroSaludo({ nick, slides }: { nick: string; slides: Slide[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (sinMovimiento() || slides.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const s = slides[Math.min(i, slides.length - 1)];
  return (
    <div
      className="a6-hero"
      data-testid="inicio-saludo"
      style={{
        ["--cta-izq" as string]: "url(./img/panel/cta-izq.webp)",
        ["--cta-centro" as string]: "url(./img/panel/cta-centro.webp)",
        ["--cta-der" as string]: "url(./img/panel/cta-der.webp)",
      } as CSSProperties}
    >
      <img className="a6-hero-fondo" src="./img/home-trofeo-fondo.webp" alt="" aria-hidden />
      <img className="a6-hero-trofeo" src="./img/home-trofeo.webp" alt="" aria-hidden />
      <div className="a6-hero-txt">
        <div className="a5-fecha">{fechaHoy()}</div>
        <h1 className="a6-saludo">
          Hola,{" "}
          <span className="a6-nick">
            <span className="roja">{nick}</span> <span className="a6-mano" aria-hidden>👋</span>
          </span>
        </h1>
        <p className="a6-sub">¿Listo para competir hoy?</p>
        <button type="button" className="a6-cta" key={i} title={s.texto} onClick={s.accion}>
          <svg viewBox="0 0 12 14" aria-hidden><path d="M0 0 12 7 0 14Z" fill="currentColor" /></svg>
          <span>{s.cta}</span>
        </button>
        <div className="a5-dots" role="tablist" aria-label="Acciones destacadas">
          {slides.map((x, k) => (
            <button key={k} type="button" role="tab" className={"a5-dot" + (k === i ? " activo" : "")} aria-label={x.cta} aria-selected={k === i} onClick={() => setI(k)} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Rangos que se ven dentro de la tarjeta «Rangos» (como en el diseño). */
const RANGOS_TARJETA = ["RANGO BRONCE", "RANGO PLATA", "RANGO ORO", "RANGO DIAMANTE", "RANGO MAESTRO"];

type Accion = { t: string; s: string; tab: TabLauncher; arte: string; icono?: string; rangos?: boolean };
const ACCIONES: Accion[] = [
  { t: "Buscar ranked", s: "Encuentra partidas competitivas", tab: "ranking", arte: "accion-mecha-1", icono: "icono-mira" },
  { t: "Torneos", s: "Participa en eventos globales", tab: "torneos", arte: "accion-mecha-2", icono: "icono-trofeo" },
  { t: "Rangos", s: "Ver todos", tab: "ranking", arte: "accion-mecha-3", rangos: true },
  { t: "Buscar equipo", s: "Forma tu squad", tab: "lfg", arte: "accion-mecha-3", icono: "icono-equipo" },
];

function TarjetaAccion({ a, k, onClick }: { a: Accion; k: number; onClick: () => void }) {
  return (
    <button type="button" className={"pv-accion2 pv-a-c" + (k + 1)} data-testid={"inicio-accion-" + (k + 1)} onClick={onClick}>
      <img className="pv-accion2-arte" src={`./img/panel/${a.arte}.webp`} alt="" aria-hidden loading="lazy" />
      <span className="pv-accion2-vis" aria-hidden>
        {a.rangos ? (
          <span className="pv-accion2-rangos">
            <img className="pv-accion2-cresta" src="./img/panel/rangos-cresta.webp" alt="" />
            <span className="pv-accion2-emblemas">
              {RANGOS_TARJETA.map((code) => (
                <span key={code} className="pv-accion2-emb">
                  <EmblemaRango code={code} size={50} />
                  <small>{RANGOS.find((x) => x.code === code)?.nombre}</small>
                </span>
              ))}
            </span>
          </span>
        ) : (
          a.icono && <img className="pv-accion2-ico" src={`./img/panel/${a.icono}.webp`} alt="" width={84} height={84} loading="lazy" />
        )}
      </span>
      <span className="pv-accion2-t">{a.t}</span>
      <span className="pv-accion2-s">{a.s}</span>
      <span className="pv-accion2-flecha" aria-hidden>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </span>
    </button>
  );
}

type Tono = "rojo" | "oro" | "azul" | "verde";
function CifraTile({ valor, cargando, etiqueta, icono, tono, extra }: { valor: number | null; cargando: boolean; etiqueta: string; icono: ReactNode; tono: Tono; extra?: string }) {
  return (
    <div className={"pv-cifra pv-tono-" + tono}>
      <span className="pv-cifra-ico" aria-hidden>{icono}</span>
      <span className="pv-cifra-num">{cargando ? "…" : cifraCorta(valor)}</span>
      <span className="pv-cifra-lbl">{etiqueta}</span>
      {extra && <span className="pv-cifra-extra">{extra}</span>}
    </div>
  );
}

/** Chips de VANTS IA (los mismos de vants.cc). */
const CHIPS_IA: { t: string; pregunta: string; icono: ReactNode }[] = [
  { t: "Crear torneo", pregunta: "¿Cómo creo mi torneo y lo transmito?", icono: <IconTrophy size={13} /> },
  { t: "Analizar stats", pregunta: "Analiza mis estadísticas y dime en qué mejorar", icono: <IconGamepad size={13} /> },
  { t: "Gestionar equipo", pregunta: "¿Cómo creo o gestiono mi equipo?", icono: <IconUsers size={13} /> },
  { t: "Ayuda", pregunta: "", icono: <IconCrosshair size={13} /> },
];

const ESTADO_TORNEO: Record<string, string> = { live: "En vivo", ongoing: "En vivo", upcoming: "Próximo", open: "Inscripciones", finished: "Finalizado" };

export type CifrasInicio = { jugadores: number | null; torneos: number | null; equipos: number | null; enDirecto: number | null };

export function PanelInicio({
  nick,
  conSesion,
  xp,
  cifras,
  cargando,
  torneos,
  ir,
  preguntarIA,
  entrar,
}: {
  nick: string;
  conSesion: boolean;
  /** XP propia del jugador con sesión (null sin sesión). */
  xp: number | null;
  cifras: CifrasInicio;
  cargando: boolean;
  torneos: TorneoDesktopItem[];
  ir: (tab: TabLauncher) => void;
  /** Abre VANTS IA y, si se da, le envía la pregunta. */
  preguntarIA: (pregunta?: string) => void;
  entrar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const estado = xp == null ? null : rangoDeXp(xp);

  const slides: Slide[] = [
    ...(conSesion ? [] : [{ cta: "Inicia sesión", texto: "Entra con tu cuenta VANTS para sumar XP y competir.", accion: entrar }]),
    { cta: "Crea tu torneo y transmítelo", texto: "Brackets automáticos, resultados en vivo y calendario de tu equipo.", accion: () => openInApp("https://vants.cc/torneos/crear") },
    { cta: "Sube de rango", texto: "Juega, suma XP y escala de Recluta a Leyenda VANTS en la escalera.", accion: () => ir("ranking") },
    { cta: "Abre VANTS Clipper", texto: "Instant Replay en GPU y subida directa a YouTube.", accion: () => ir("clips") },
  ];

  // Torneos destacados: primero los en curso, luego los próximos (como /api/tournaments en la web).
  const destacados = [...torneos]
    .filter((t) => t.estado !== "finished")
    .sort((a, b) => Number(b.estado === "ongoing") - Number(a.estado === "ongoing"))
    .slice(0, 2);

  return (
    <div className="pv-panel" data-testid="vants-panel-inicio">
      <div className="pv-grid">
        <div className="pv-a-hero"><HeroSaludo nick={nick} slides={slides} /></div>

        <div className="pv-card pv-a-stats" data-testid="inicio-estadisticas">
          <h2 className="pv-card-t"><span className="pv-barras" aria-hidden><i /><i /><i /></span>Estadísticas globales</h2>
          <div className="pv-cifras">
            <CifraTile valor={cifras.jugadores} cargando={cargando} etiqueta="Jugadores" icono={<IconGamepad size={20} />} tono="rojo" />
            <CifraTile valor={cifras.torneos} cargando={cargando} etiqueta="Torneos" icono={<IconTrophy size={20} />} tono="oro" />
            <CifraTile valor={cifras.equipos} cargando={cargando} etiqueta="Equipos" icono={<IconUsers size={20} />} tono="azul" />
            <CifraTile valor={cifras.enDirecto} cargando={cargando} etiqueta="En directo" icono={<IconBroadcast size={20} />} tono="verde" extra="Twitch y Kick" />
          </div>
        </div>

        {ACCIONES.map((a, k) => (
          <TarjetaAccion key={a.t} a={a} k={k} onClick={() => ir(a.tab)} />
        ))}

        <div className="pv-card pv-ia pv-a-ia" data-testid="inicio-ia">
          <div className="pv-ia-cab">
            <img src="./img/vants-ai-logo.webp" alt="" aria-hidden width={34} height={34} />
            <div><div className="pv-ia-nombre">VANTS IA</div><div className="pv-ia-sub">Tu asistente inteligente</div></div>
          </div>
          <div className="pv-ia-chat">
            <div className="pv-ia-burbuja">Hola, {conSesion ? nick : "jugador"} 👋<br />¿En qué te ayudo hoy?</div>
          </div>
          <form className="pv-ia-form" onSubmit={(e) => { e.preventDefault(); preguntarIA(texto); setTexto(""); }}>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pregunta algo o dale una orden…" aria-label="Pregunta a VANTS IA" maxLength={500} />
            <button type="submit" aria-label="Enviar a VANTS IA">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
            </button>
          </form>
          <div className="pv-ia-chips">
            {CHIPS_IA.map((c) => (
              <button key={c.t} type="button" onClick={() => preguntarIA(c.pregunta)}>{c.icono} {c.t}</button>
            ))}
          </div>
        </div>

        <div className="pv-card pv-a-rangos" data-testid="inicio-rangos">
          <div className="pv-card-cab">
            <h2 className="pv-card-t"><IconTrophy size={15} /> Rangos competitivos</h2>
            <button type="button" className="pv-ver" onClick={() => ir("ranking")}>Ver todos ›</button>
          </div>
          <div className="pv-rangos">
            {RANGOS.map((r) => (
              <button key={r.code} type="button" className={"pv-rango" + (estado?.actual.code === r.code ? " actual" : "")} title={r.lema} onClick={() => ir("ranking")}>
                <EmblemaRango code={r.code} size={44} />
                <span>{r.nombre}</span>
              </button>
            ))}
          </div>
          {estado && (
            <div className="pv-mi-rango">
              <span>Tu rango: <b style={{ color: estado.actual.color }}>{estado.actual.nombre}</b></span>
              <span className="pv-barra" aria-hidden><i style={{ width: Math.round(estado.progreso * 100) + "%", background: estado.actual.color }} /></span>
              <span>{estado.siguiente ? Math.round(estado.progreso * 100) + "% a " + estado.siguiente.nombre : "Rango máximo"}</span>
            </div>
          )}
        </div>

        <div className="pv-card pv-a-torneos" data-testid="inicio-torneos">
          <div className="pv-card-cab">
            <h2 className="pv-card-t"><IconTrophy size={15} /> Torneos destacados</h2>
            <button type="button" className="pv-ver" onClick={() => ir("torneos")}>Ver todos ›</button>
          </div>
          <div className="pv-torneos">
            {cargando && !destacados.length && <div className="pv-vacio">Cargando torneos…</div>}
            {!cargando && !destacados.length && <div className="pv-vacio">Inscripciones de la Temporada S4 próximamente.</div>}
            {destacados.map((t) => {
              const vivo = t.estado === "live" || t.estado === "ongoing";
              const meta = [t.game?.nombre, t.formato, t.max_equipos ? t.max_equipos + " equipos" : null].filter(Boolean).join(" · ");
              return (
                <button key={t.slug} type="button" className="pv-torneo" onClick={() => openInApp(`https://vants.cc/torneos/${t.slug}`)}>
                  <span className="pv-torneo-art" aria-hidden>
                    <img src="./img/home-trofeo.webp" alt="" loading="lazy" />
                    <b>VANTS</b>
                  </span>
                  <span className="pv-torneo-info">
                    <span className={"pv-chip" + (vivo ? " vivo" : "")}>{ESTADO_TORNEO[t.estado] || t.estado}</span>
                    <span className="pv-torneo-n">{t.nombre}</span>
                    {meta && <span className="pv-torneo-m">{meta}</span>}
                  </span>
                  <span className="pv-torneo-cta">{vivo ? "Ver directo" : "Ver torneo"}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
