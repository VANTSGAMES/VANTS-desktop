import { useEffect, useRef, useState, type ReactNode } from "react";
import { openInApp, type JugadorItem } from "../lib/vantsApi";
import {
  IconCalendar,
  IconChevronRight,
  IconClapper,
  IconCrosshair,
  IconGamepad,
  IconGlobe,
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
  IconGear,
  IconLogout,
  IconExternal,
} from "./CarbonIcons";
import type { TabLauncher } from "../lib/iaLauncher";

/**
 * Menú lateral del launcher igual que el de vants.cc con sesión (Layout.tsx → Sidebar):
 * buscador, selector de juego, bloque JUGAR con el rango, Estadísticas, Clips y biblioteca,
 * Comunidad desplegable, tarjeta Equipo, Marketplace · PRO y abajo el perfil con su menú (como FACEIT).
 * Lo que vive en el launcher abre su pestaña; lo que solo existe en la web abre vants.cc.
 */

export type JuegoRail = "valorant" | "cs2" | "fortnite" | "fc27" | "freefire" | "lol" | "wildrift" | "warzone" | "mlbb";
type Juego = JuegoRail;
/** Mismos juegos, orden e iconos que el selector de vants.cc (client/src/lib/juegos.ts). */
export const JUEGOS_RAIL: { id: Juego; corto: string; nombre: string; img: string }[] = [
  { id: "valorant", corto: "VAL", nombre: "VALORANT", img: "./img/juegos/valorant.jpg" },
  { id: "cs2", corto: "CS2", nombre: "Counter-Strike 2", img: "./img/juegos/cs2.jpg" },
  { id: "fortnite", corto: "FN", nombre: "Fortnite", img: "./img/juegos/fortnite.jpg" },
  { id: "fc27", corto: "FC", nombre: "EA SPORTS FC 27", img: "./img/juegos/fc27.jpg" },
  { id: "freefire", corto: "FF", nombre: "Free Fire", img: "./img/juegos/freefire.jpg" },
  { id: "lol", corto: "LOL", nombre: "League of Legends", img: "./img/juegos/lol.jpg" },
  { id: "wildrift", corto: "WR", nombre: "League of Legends: Wild Rift", img: "./img/juegos/wildrift.jpg" },
  { id: "warzone", corto: "WZ", nombre: "Call of Duty: Warzone", img: "./img/juegos/warzone.jpg" },
  { id: "mlbb", corto: "MLBB", nombre: "Mobile Legends: Bang Bang", img: "./img/juegos/mlbb.jpg" },
];
/** Juegos con estadísticas dentro del perfil del launcher; el resto solo tiene Track en la web. */
const CON_PERFIL = new Set<Juego>(["cs2", "valorant", "fortnite"]);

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
  /** Jugador con sesión para el pie del lateral (null = invitado). */
  yo: { nombre: string; foto: string | null; xp: number } | null;
  /** Abre el perfil propio en una pestaña (Juegos o Configuración), opcionalmente en un juego. */
  abrirPerfil: (pestana: "juegos" | "configuracion", juego?: "cs2" | "valorant" | "fortnite") => void;
  /** Torneos dentro del launcher, filtrados (Agenda = próximos, Resultados = finalizados). */
  abrirTorneos: (estado: "all" | "upcoming" | "finished") => void;
  /** Clasificación dentro del launcher (jugadores o equipos). */
  abrirRanking: (vista: "jugadores" | "equipos") => void;
  cerrarSesion: () => void;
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
function SelectorJuego({ juego, cambiar, verStats }: { juego: Juego; cambiar: (j: Juego) => void; verStats: (j: Juego | null) => void }) {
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
        <span className="rv-juego-ico" aria-hidden="true"><img src={actual.img} alt="" /></span>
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
              <span className="rv-juego-ico sm" aria-hidden="true"><img src={j.img} alt="" loading="lazy" /></span>
              <span>{j.nombre}</span>
            </button>
          ))}
          <button type="button" className="rv-juego-track" onClick={() => { setAbierto(false); verStats(actual.id); }}>
            <IconPulse size={13} aria-hidden="true" />
            <span>Estadísticas de {actual.corto}</span>
          </button>
          <button type="button" className="rv-juego-track" onClick={() => { setAbierto(false); verStats(null); }}>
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

type Estado = "online" | "ausente" | "ocupado" | "invisible";
const ESTADOS: { id: Estado; label: string; color: string }[] = [
  { id: "online", label: "En línea", color: "#2bd65a" },
  { id: "ausente", label: "Ausente", color: "#f5c542" },
  { id: "ocupado", label: "No molestar", color: "#ff2b3d" },
  { id: "invisible", label: "Invisible", color: "#8d949e" },
];
const CLAVE_ESTADO = "vants_estado_v1";
function leerEstado(): Estado {
  try {
    const v = localStorage.getItem(CLAVE_ESTADO) as Estado | null;
    return v && ESTADOS.some((e) => e.id === v) ? v : "online";
  } catch {
    return "online";
  }
}

function IconInfo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" strokeLinecap="round" />
    </svg>
  );
}
function IconAyuda({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01" strokeLinecap="round" />
    </svg>
  );
}

/** Pie del lateral: el jugador y su menú (ordenado como el de FACEIT). */
function PerfilPie(p: Pick<Props, "yo" | "ir" | "abrirPerfil" | "cerrarSesion" | "entrar" | "rangoNombre" | "rangoColor" | "isPc">) {
  const [abierto, setAbierto] = useState(false);
  const [sub, setSub] = useState<null | "estado" | "saber" | "org">(null);
  const [estado, setEstado] = useState<Estado>(leerEstado);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) { setAbierto(false); setSub(null); }
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setAbierto(false); setSub(null); } };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", cerrar); document.removeEventListener("keydown", esc); };
  }, [abierto]);

  const est = ESTADOS.find((e) => e.id === estado) || ESTADOS[0];
  const hacer = (fn: () => void) => () => { setAbierto(false); setSub(null); fn(); };
  const cambiarEstado = (e: Estado) => {
    setEstado(e);
    try { localStorage.setItem(CLAVE_ESTADO, e); } catch { /* ignorar */ }
    setSub(null);
  };

  if (!p.yo) {
    return (
      <button type="button" className="rv-yo" onClick={p.entrar} data-testid="rail-perfil">
        <span className="rv-yo-av"><img src="./brand/vants-mark.png" alt="" className="logo" /></span>
        <span className="rv-yo-txt"><strong>Invitado</strong><small>Iniciar sesión</small></span>
      </button>
    );
  }

  const flecha = <IconChevronRight size={14} aria-hidden="true" />;
  return (
    <div className="rv-yo-caja" ref={caja}>
      {abierto && (
        <div className="rv-yo-menu" role="menu" aria-label="Menú del perfil">
          <button type="button" role="menuitem" className="rv-yo-cab" onClick={hacer(() => p.abrirPerfil("juegos"))}>
            <span className="rv-yo-av lg">{p.yo.foto ? <img src={p.yo.foto} alt="" /> : <img src="./brand/vants-mark.png" alt="" className="logo" />}</span>
            <span className="rv-yo-txt"><strong>{p.yo.nombre}</strong><small>Ver perfil</small></span>
          </button>
          <div className="rv-yo-sep" />
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub === "estado"} onClick={() => setSub(sub === "estado" ? null : "estado")}>
            <span className="rv-yo-dot" style={{ background: est.color }} aria-hidden="true" />
            <span>{est.label}</span>{flecha}
          </button>
          {sub === "estado" && (
            <div className="rv-yo-sub" role="menu">
              {ESTADOS.map((e) => (
                <button key={e.id} type="button" role="menuitemradio" aria-checked={e.id === estado} onClick={() => cambiarEstado(e.id)}>
                  <span className="rv-yo-dot" style={{ background: e.color }} aria-hidden="true" /><span>{e.label}</span>
                </button>
              ))}
            </div>
          )}
          <div className="rv-yo-sep" />
          <button type="button" role="menuitem" onClick={hacer(() => p.ir("ranking"))} title="Tu XP y rango VANTS">
            <span className="rv-yo-xp" style={{ borderColor: p.rangoColor || "#ff6a1f" }} aria-hidden="true" />
            <span>{p.yo.xp.toLocaleString("es-VE")} XP{p.rangoNombre ? ` · ${p.rangoNombre}` : ""}</span>
          </button>
          <div className="rv-yo-sep" />
          <button type="button" role="menuitem" onClick={hacer(() => (p.isPc ? p.abrirPerfil("configuracion") : openInApp(WEB + "/perfil")))}>
            <IconGear size={16} /><span>Ajustes</span>
          </button>
          <button type="button" role="menuitem" onClick={hacer(() => p.ir("planes"))}>
            <IconStar size={16} /><span>Suscripciones</span>{flecha}
          </button>
          <button type="button" role="menuitem" onClick={hacer(() => p.ir("ia"))}>
            <IconAyuda /><span>Soporte</span>
          </button>
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub === "saber"} onClick={() => setSub(sub === "saber" ? null : "saber")}>
            <IconInfo /><span>Saber más</span>{flecha}
          </button>
          {sub === "saber" && (
            <div className="rv-yo-sub" role="menu">
              <button type="button" role="menuitem" onClick={hacer(web("/guia"))}><span>Guía del jugador</span><IconExternal size={12} /></button>
              <button type="button" role="menuitem" onClick={hacer(() => p.ir("legal"))}><span>Términos y privacidad</span></button>
            </div>
          )}
          <div className="rv-yo-sep" />
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub === "org"} onClick={() => setSub(sub === "org" ? null : "org")}>
            <span className="rv-yo-sin-ico" /><span>Organizadores</span>{flecha}
          </button>
          {sub === "org" && (
            <div className="rv-yo-sub" role="menu">
              <button type="button" role="menuitem" onClick={hacer(web("/torneos/crear"))}><span>Crear torneo</span><IconExternal size={12} /></button>
              <button type="button" role="menuitem" onClick={hacer(() => p.ir("torneos"))}><span>Ver torneos</span></button>
            </div>
          )}
          <div className="rv-yo-sep" />
          <button type="button" role="menuitem" onClick={hacer(p.cerrarSesion)}>
            <IconLogout size={16} /><span>Cerrar sesión</span>
          </button>
        </div>
      )}
      <button
        type="button"
        className={"rv-yo" + (abierto ? " abierto" : "")}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => { setAbierto((v) => !v); setSub(null); }}
        data-testid="rail-perfil"
      >
        <span className="rv-yo-av">
          {p.yo.foto ? <img src={p.yo.foto} alt="" /> : <img src="./brand/vants-mark.png" alt="" className="logo" />}
          <i className="rv-yo-online" style={{ background: est.color }} aria-hidden="true" />
        </span>
        <span className="rv-yo-txt"><strong>{p.yo.nombre}</strong><small style={{ color: est.color }}>{est.label}</small></span>
      </button>
    </div>
  );
}

export function RailVants(p: Props) {
  const { tab, ir } = p;
  const [statsAbierto, setStatsAbierto] = useState(false);
  const [comunidadAbierta, setComunidadAbierta] = useState(true);

  const jugar: Fila[] = [
    { label: "Inicio", icono: <IconHome size={16} />, activo: tab === "inicio", accion: () => ir("inicio") },
    { label: "VALORANT", icono: <img src="./img/juegos/valorant.jpg" alt="" className="rv-ico-juego" />, activo: tab === "valorant", accion: () => ir("valorant"), pill: "NUEVO" },
    { label: "Rankeds", icono: <IconCrosshair size={16} />, accion: () => p.abrirRanking("jugadores") },
    { label: "Torneos", icono: <IconTrophy size={16} />, activo: tab === "torneos", accion: () => p.abrirTorneos("all"), pill: p.torneosAbiertos ? String(p.torneosAbiertos) : undefined, pillSuave: true },
    // Crear un torneo solo existe en vants.cc: se abre dentro del launcher en su ventana.
    { label: "Crear torneo", icono: <IconPlusCircle size={16} />, accion: web("/torneos/crear"), pill: "ORGANIZA" },
    { label: "Agenda", icono: <IconCalendar size={16} />, accion: () => p.abrirTorneos("upcoming") },
    { label: "Resultados", icono: <IconAward size={16} />, accion: () => p.abrirTorneos("finished") },
  ];

  const comunidad: Fila[] = [
    { label: "Directos", icono: <IconLiveDot size={13} />, accion: () => ir("directos") },
    { label: "Miembros", icono: <IconUsers size={14} />, accion: () => p.abrirRanking("jugadores") },
    { label: "Patrocinantes", icono: <IconGlobe size={14} />, accion: web("/patrocinadores") },
  ];

  const statsActivo = tab === "ranking";
  const clipsActivo = tab === "clips" || tab === "juegos" || tab === "shield";
  const comunidadActiva = false;
  const statsVisible = statsAbierto || statsActivo;
  const comunidadVisible = comunidadAbierta || comunidadActiva;

  /** Estadísticas de un juego: en el perfil del launcher si las tiene; si no, su Track de vants.cc. */
  const verStats = (j: Juego | null) => {
    if (j === "valorant") return ir("valorant");
    if (j && !CON_PERFIL.has(j)) return openInApp(`${WEB}/track/${j}`);
    if (!p.conSesion) return p.entrar();
    p.abrirPerfil("juegos", (j as "cs2" | "valorant" | "fortnite" | null) || undefined);
  };

  const paginas: Pagina[] = [
    ...JUEGOS_RAIL.map((j) => ({ label: j.nombre, claves: j.corto + " track estadisticas", accion: () => verStats(j.id) })),
    ...jugar.map((f) => ({ label: f.label, accion: f.accion })),
    { label: "Mis estadísticas", claves: "stats perfil", accion: () => (p.conSesion ? p.abrirPerfil("juegos") : p.entrar()) },
    { label: "VANTS Track", claves: "todos los juegos", accion: () => verStats(null) },
    { label: "Ranking global", claves: "elo xp", accion: () => ir("ranking") },
    { label: "Clips", claves: "clipper replay", accion: () => ir("clips") },
    ...(p.isPc ? [{ label: "Biblioteca", claves: "juegos instalados", accion: () => ir("juegos") }] : []),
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
        <SelectorJuego juego={p.juego} cambiar={p.cambiarJuego} verStats={verStats} />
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
            <button type="button" className={"rv-single" + (statsActivo ? " activo" : "")} onClick={() => (p.conSesion ? p.abrirPerfil("juegos") : ir("ranking"))}>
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
              <button type="button" className="rv-sublink" onClick={() => (p.conSesion ? p.abrirPerfil("juegos") : p.entrar())}>
                <IconUser size={14} />
                <span>Mis estadísticas</span>
              </button>
              <button type="button" className={"rv-sublink" + (statsActivo ? " activo" : "")} onClick={() => ir("ranking")}>
                <IconTrophy size={14} />
                <span>Ranking global</span>
              </button>
            </div>
          )}
        </div>

        {/* Clips, biblioteca y Shield («VANTS PC» solo se anuncia en la web) */}
        <div className={"rv-card" + (clipsActivo ? " activo-card" : "")}>
          <div className="rv-list">
            <Enlace f={{ label: "Clips", icono: <IconClapper size={16} />, activo: tab === "clips", accion: () => ir("clips"), pill: p.clips ? String(p.clips) : undefined, pillSuave: true }} />
            {p.isPc && (
              <Enlace f={{ label: "Biblioteca", icono: <IconGamepad size={16} />, activo: tab === "juegos", accion: () => ir("juegos") }} />
            )}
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
          <button type="button" className="rv-team-foot" onClick={() => p.abrirRanking("equipos")}>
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
        <PerfilPie yo={p.yo} ir={ir} abrirPerfil={p.abrirPerfil} cerrarSesion={p.cerrarSesion} entrar={p.entrar} rangoNombre={p.rangoNombre} rangoColor={p.rangoColor} isPc={p.isPc} />
      </div>
    </aside>
  );
}
