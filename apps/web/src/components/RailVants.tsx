import { useEffect, useRef, useState, type ReactNode } from "react";
import { openInApp, type JugadorItem } from "../lib/vantsApi";
import {
  IconCalendar,
  IconChevronRight,
  IconClapper,
  IconCrosshair,
  IconGamepad,
  IconGlobe,
  IconHeadset,
  IconHome,
  IconLiveDot,
  IconPulse,
  IconSearch,
  IconShield,
  IconStar,
  IconTrophy,
  IconUser,
  IconUsers,
  IconCrown,
  IconBookmark,
  IconRocket,
} from "./CarbonIcons";
import type { TabLauncher } from "../lib/iaLauncher";

/**
 * Menú lateral del launcher igual que el de vants.cc con sesión (Layout.tsx → Sidebar):
 * buscador, selector de juego, bloque JUGAR con el rango, Estadísticas, Clips + VANTS PC,
 * Comunidad desplegable, tarjeta Equipo y pie fijo Marketplace · PRO · Soporte · Guía.
 * Lo que vive en el launcher abre su pestaña; lo que solo existe en la web abre vants.cc.
 */

type Juego = "cs2" | "valorant" | "fortnite" | "lol" | "warzone";

export const JUEGOS_RAIL: { id: Juego; corto: string; nombre: string }[] = [
  { id: "valorant", corto: "VAL", nombre: "VALORANT" },
  { id: "cs2", corto: "CS2", nombre: "Counter-Strike 2" },
  { id: "fortnite", corto: "FN", nombre: "Fortnite" },
  { id: "lol", corto: "LOL", nombre: "League of Legends" },
  { id: "warzone", corto: "WZ", nombre: "Warzone" },
];

const WEB = "https://vants.cc";
const web = (ruta: string) => () => openInApp(WEB + ruta);

interface Props {
  tab: TabLauncher;
  ir: (tab: TabLauncher) => void;
  conSesion: boolean;
  rangoNombre: string | null;
  rangoColor: string | null;
  juego: Juego;
  cambiarJuego: (j: Juego) => void;
  torneosAbiertos: number;
  clips: number;
  enVivo: number;
  isPc: boolean;
  shieldAlerta: boolean;
  jugadores: JugadorItem[];
  verJugador: (pid: string) => void;
  entrar: () => void;
}

interface Pagina { label: string; claves?: string; accion: () => void }

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Buscador del lateral: páginas de VANTS y jugadores del circuito. */
function Buscador({ paginas, jugadores, verJugador }: { paginas: Pagina[]; jugadores: JugadorItem[]; verJugador: (pid: string) => void }) {
  const [q, setQ] = useState("");
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [abierto]);

  const t = sinAcentos(q.trim());
  const pags = t ? paginas.filter((p) => sinAcentos(p.label + " " + (p.claves || "")).includes(t)).slice(0, 6) : [];
  const jugs = t ? jugadores.filter((j) => sinAcentos(j.nick || "").includes(t)).slice(0, 5) : [];
  const elegir = (fn: () => void) => { setAbierto(false); setQ(""); fn(); };

  return (
    <div className="rv-buscar" ref={caja}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pags[0]) elegir(pags[0].accion);
          else if (jugs[0]) elegir(() => verJugador(jugs[0].pid));
        }}
      >
        <IconSearch size={15} aria-hidden="true" />
        <input
          type="search"
          value={q}
          placeholder="Búsqueda"
          aria-label="Buscar páginas y jugadores de VANTS"
          onChange={(e) => { setQ(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)}
          onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}
        />
      </form>
      {abierto && t && (
        <div className="rv-buscar-menu" role="listbox">
          {!pags.length && !jugs.length && <div className="rv-buscar-vacio">Sin resultados</div>}
          {pags.map((p) => (
            <button key={"p" + p.label} type="button" onClick={() => elegir(p.accion)}>
              <IconChevronRight size={13} aria-hidden="true" />
              <span>{p.label}</span>
            </button>
          ))}
          {jugs.length > 0 && <div className="rv-buscar-sep">Jugadores</div>}
          {jugs.map((j) => (
            <button key={j.pid} type="button" onClick={() => elegir(() => verJugador(j.pid))}>
              <IconUser size={13} aria-hidden="true" />
              <span>{j.nick}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Selector del juego activo (mismo aspecto que el de la web). */
function SelectorJuego({ juego, cambiar }: { juego: Juego; cambiar: (j: Juego) => void }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [abierto]);
  const actual = JUEGOS_RAIL.find((j) => j.id === juego) || JUEGOS_RAIL[0];
  return (
    <div className="rv-juego" ref={caja}>
      <button type="button" className="rv-juego-btn" aria-expanded={abierto} aria-haspopup="listbox" onClick={() => setAbierto((v) => !v)} title="Juego activo">
        <span className="rv-juego-ico" aria-hidden="true">{actual.corto}</span>
        <span className="rv-juego-nombre">{actual.nombre.toUpperCase()}</span>
        <Chevron abierto={abierto} />
      </button>
      {abierto && (
        <div className="rv-juego-menu" role="listbox">
          {JUEGOS_RAIL.map((j) => (
            <button
              key={j.id}
              type="button"
              role="option"
              aria-selected={j.id === juego}
              className={j.id === juego ? "activo" : undefined}
              onClick={() => { cambiar(j.id); setAbierto(false); }}
            >
              <span className="rv-juego-ico sm" aria-hidden="true">{j.corto}</span>
              <span>{j.nombre}</span>
            </button>
          ))}
          <button type="button" className="rv-juego-track" onClick={() => { setAbierto(false); openInApp(`${WEB}/track/${actual.id}`); }}>
            <IconPulse size={13} aria-hidden="true" />
            <span>Estadísticas de {actual.corto} en Track</span>
          </button>
          <button type="button" className="rv-juego-track" onClick={() => { setAbierto(false); openInApp(`${WEB}/track`); }}>
            <IconGlobe size={13} aria-hidden="true" />
            <span>Todos los juegos (Track)</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Chevron({ abierto, className = "" }: { abierto: boolean; className?: string }) {
  return (
    <svg className={"rv-chev " + (abierto ? "open " : "") + className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconPlusCircle({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" strokeLinecap="round" />
    </svg>
  );
}

function IconPlus({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function IconAward({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="9" r="6" /><path d="M8.5 14 7 22l5-3 5 3-1.5-8" strokeLinejoin="round" />
    </svg>
  );
}

interface Fila { label: string; icono: ReactNode; activo?: boolean; accion: () => void; pill?: string; pillSuave?: boolean }

function Enlace({ f }: { f: Fila }) {
  return (
    <button type="button" className={"rv-link" + (f.activo ? " activo" : "")} onClick={f.accion} aria-current={f.activo ? "page" : undefined}>
      {f.icono}
      <span>{f.label}</span>
      {f.pill && <span className={"rv-pill" + (f.pillSuave ? " subtle" : "")}>{f.pill}</span>}
    </button>
  );
}

export function RailVants(p: Props) {
  const { tab, ir } = p;
  const [statsAbierto, setStatsAbierto] = useState(false);
  const [comunidadAbierta, setComunidadAbierta] = useState(true);

  const jugar: Fila[] = [
    { label: "Inicio", icono: <IconHome size={16} />, activo: tab === "inicio", accion: () => ir("inicio") },
    { label: "Rankeds", icono: <IconCrosshair size={16} />, accion: web("/rankeds") },
    { label: "Torneos", icono: <IconTrophy size={16} />, activo: tab === "torneos", accion: () => ir("torneos"), pill: p.torneosAbiertos ? String(p.torneosAbiertos) : undefined, pillSuave: true },
    { label: "Crear torneo", icono: <IconPlusCircle size={16} />, accion: web("/torneos/crear"), pill: "ORGANIZA" },
    { label: "Agenda", icono: <IconCalendar size={16} />, accion: web("/agenda") },
    { label: "Resultados", icono: <IconAward size={16} />, accion: web("/resultados") },
  ];

  const comunidad: Fila[] = [
    { label: "Directos y hub", icono: <IconLiveDot size={13} />, activo: tab === "directos", accion: () => ir("directos") },
    { label: "Miembros", icono: <IconUsers size={14} />, accion: web("/sala") },
    { label: "Eventos", icono: <IconRocket size={14} />, accion: web("/comunidad/eventos") },
    { label: "Noticias", icono: <IconBookmark size={14} />, accion: web("/noticias") },
    { label: "Patrocinantes", icono: <IconGlobe size={14} />, accion: web("/patrocinadores") },
  ];

  const statsActivo = tab === "ranking";
  const clipsActivo = tab === "clips" || tab === "juegos" || tab === "shield";
  const comunidadActiva = tab === "directos";
  const statsVisible = statsAbierto || statsActivo;
  const comunidadVisible = comunidadAbierta || comunidadActiva;

  const paginas: Pagina[] = [
    ...JUEGOS_RAIL.map((j) => ({ label: j.nombre, claves: j.corto + " track estadisticas", accion: web(`/track/${j.id}`) })),
    ...jugar.map((f) => ({ label: f.label, accion: f.accion })),
    { label: "Mis estadísticas", claves: "stats", accion: () => ir("ranking") },
    { label: "VANTS Track", claves: "todos los juegos", accion: web("/track") },
    { label: "Ranking global", claves: "elo xp", accion: () => ir("ranking") },
    { label: "Clips", claves: "clipper replay", accion: () => ir("clips") },
    { label: "Biblioteca PC", claves: "juegos vants pc", accion: () => ir("juegos") },
    ...comunidad.map((f) => ({ label: f.label, accion: f.accion })),
    { label: "Buscar equipo", claves: "lfg scrims compañeros", accion: () => ir("lfg") },
    { label: "Marketplace", claves: "tienda", accion: () => ir("tienda") },
    { label: "Planes PRO", claves: "membresia", accion: () => ir("planes") },
    { label: "VANTS IA", claves: "soporte ayuda asistente", accion: () => ir("ia") },
    { label: "Perfil", accion: () => ir("perfil") },
    { label: "Legal y privacidad", claves: "terminos eula", accion: () => ir("legal") },
    ...(p.isPc ? [{ label: "VANTS Shield", claves: "anticheat", accion: () => ir("shield") }] : []),
  ];

  return (
    <aside className="fc-sidebar rv-rail" aria-label="Navegación lateral" data-testid="vants-sidebar">
      <div className="rv-top">
        <Buscador paginas={paginas} jugadores={p.jugadores} verJugador={p.verJugador} />
        <SelectorJuego juego={p.juego} cambiar={p.cambiarJuego} />
      </div>

      <nav className="rv-scroll" aria-label="Principal">
        {/* Bloque principal JUGAR */}
        <div className="rv-card rv-play">
          <div className="rv-play-head">
            <button type="button" className="rv-play-title" onClick={() => ir("inicio")}>JUGAR</button>
            <button
              type="button"
              className="rv-rank-pill"
              title={p.conSesion ? "Tu rango VANTS" : "Inicia sesión para ver tu rango"}
              onClick={() => (p.conSesion ? ir("perfil") : p.entrar())}
            >
              <span className="rv-rank-dot" style={{ background: p.rangoColor || "#8d949e" }} aria-hidden="true" />
              <span>{p.rangoNombre || "Sin rango"}</span>
            </button>
          </div>
          <div className="rv-list">
            {jugar.map((f) => <Enlace key={f.label} f={f} />)}
          </div>
        </div>

        {/* Estadísticas */}
        <div className={"rv-card" + (statsActivo ? " activo-card" : "")}>
          <div className="rv-row-head">
            <button type="button" className={"rv-single" + (statsActivo ? " activo" : "")} onClick={() => ir("ranking")}>
              <IconPulse size={16} />
              <span>Estadísticas</span>
            </button>
            <button
              type="button"
              className="rv-expand-btn"
              aria-expanded={statsVisible}
              aria-label="Ver accesos de estadísticas"
              onClick={() => setStatsAbierto((v) => !v)}
            >
              <Chevron abierto={statsVisible} />
            </button>
          </div>
          {statsVisible && (
            <div className="rv-sublist">
              <button type="button" className={"rv-sublink" + (statsActivo ? " activo" : "")} onClick={() => ir("ranking")}>
                <IconTrophy size={14} />
                <span>Ranking global</span>
              </button>
            </div>
          )}
        </div>

        {/* Clips y VANTS PC */}
        <div className={"rv-card" + (clipsActivo ? " activo-card" : "")}>
          <div className="rv-list">
            <Enlace f={{ label: "Clips", icono: <IconClapper size={16} />, activo: tab === "clips", accion: () => ir("clips"), pill: p.clips ? String(p.clips) : undefined, pillSuave: true }} />
            <Enlace f={{ label: "VANTS PC", icono: <IconGamepad size={16} />, activo: tab === "juegos", accion: () => ir("juegos"), pill: "APP", pillSuave: true }} />
            {p.isPc && (
              <Enlace f={{ label: "VANTS Shield", icono: <IconShield size={16} />, activo: tab === "shield", accion: () => ir("shield"), pill: p.shieldAlerta ? "!" : "OK", pillSuave: !p.shieldAlerta }} />
            )}
          </div>
        </div>

        {/* Comunidad */}
        <div className={"rv-card" + (comunidadActiva ? " activo-card" : "")}>
          <button type="button" className="rv-group-btn" aria-expanded={comunidadVisible} onClick={() => setComunidadAbierta((v) => !v)}>
            <IconUsers size={16} />
            <span>Comunidad</span>
            {p.enVivo > 0 && (
              <span className="rv-live" title={`${p.enVivo} en vivo en Comunidad`}>
                <span className="rv-live-dot" aria-hidden="true" />
                LIVE
              </span>
            )}
            <Chevron abierto={comunidadVisible} className="ml-auto" />
          </button>
          {comunidadVisible && (
            <div className="rv-sublist">
              {comunidad.map((f) => (
                <button key={f.label} type="button" className={"rv-sublink" + (f.activo ? " activo" : "")} onClick={f.accion}>
                  {f.icono}
                  <span>{f.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Equipo / buscar compañeros */}
        <div className={"rv-card rv-team" + (tab === "lfg" ? " activo-card" : "")}>
          <button type="button" className="rv-team-main" onClick={() => ir("lfg")}>
            <span className="rv-team-plus" aria-hidden="true"><IconPlus size={16} /></span>
            <strong>Equipo</strong>
            <small>Buscar compañeros</small>
          </button>
          <button type="button" className="rv-team-foot" onClick={web("/equipos")}>
            Ver equipos del circuito →
          </button>
        </div>
      </nav>

      {/* Tarjeta inferior fija */}
      <div className="rv-foot">
        <div className="rv-foot-main">
          <button type="button" className={"rv-shop" + (tab === "tienda" ? " activo" : "")} onClick={() => ir("tienda")}>
            <IconStar size={16} />
            <span>Marketplace</span>
          </button>
          <button type="button" className={"rv-pro" + (tab === "planes" ? " activo" : "")} onClick={() => ir("planes")}>
            <IconCrown size={13} />
            <span>PRO</span>
          </button>
        </div>
        <div className="rv-foot-sub">
          <button type="button" className={tab === "ia" ? "activo" : undefined} onClick={() => ir("ia")}>
            <IconHeadset size={13} />
            <span>Soporte</span>
          </button>
          <button type="button" onClick={web("/guia")}>
            <IconGlobe size={13} />
            <span>Guía</span>
          </button>
          <button type="button" className={tab === "legal" ? "activo" : undefined} onClick={() => ir("legal")}>
            <IconShield size={13} />
            <span>Legal</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
