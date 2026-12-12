import { useEffect, useState, type ReactNode } from "react";
import { conectarRiot, estadoRiot, fetchProgresoValorant, openInApp, sincronizarRiot, type EstadoRiot, type InsigniaCatalogItem, type JugadorItem, type ProgresoValorant } from "../lib/vantsApi";
import { CATEGORIAS, PESTANAS_CLASIF, PanelValorant, ROLES, VISTAS, type Vista } from "./PanelValorant";
import { VistaClips, VistaDirectos, VistaTienda, VistaTorneos, type ClipPortada } from "./PortadaExtras";
import type { DirectoItem, EquipoFaceitItem, TorneoDesktopItem } from "../lib/vantsApi";
import { AccesosPie, type MenuAppProps } from "./MenuApp";
import { Campana } from "./Campana";
import { Ico } from "./Ico";
import { VistaRecargarNueva, VistaSoporteNueva, VistaTransaccionesNueva } from "./PortadaCompras";
import { VistaEquipoNueva, VistaEventosNueva, VistaInventarioNueva } from "./PortadaNuevas";
import { VistaAgenda, VistaCanjear, VistaCopas, VistaEquipo, VistaHistorial, VistaLigas, VistaModo, VistaPartidos, type DatosMas, type Modo, type PlanPortada } from "./PortadaMas";

/**
 * Portada del launcher: tracker de VALORANT a pantalla completa.
 * Menú de iconos a la izquierda (Resumen, Combate, Agentes, Mapas, Armas, Clasificación),
 * barra superior que cambia con cada sección y el panel a la derecha.
 */

type Extra = "directos" | "clips" | "torneos" | "tienda" | "historial" | "equipo";
type Sub = Modo | "recargar" | "canjear" | "transacciones" | "inventario" | "soporte" | "partidos" | "ligas" | "copas" | "agenda" | "eventos";
type VistaP = Vista | Extra | Sub;
/** Pantallas que cuelgan de un icono del menú (se eligen con las pestañas de arriba). */
const PADRE: Partial<Record<VistaP, VistaP>> = {
  unrated: "combate", deathmatch: "combate", spikerush: "combate", escalada: "combate",
  recargar: "tienda", canjear: "tienda", transacciones: "tienda", inventario: "tienda", soporte: "tienda",
  partidos: "torneos", ligas: "torneos", copas: "torneos", agenda: "torneos", eventos: "torneos",
};
const MODOS_TAB: [VistaP, string][] = [["combate", "COMPETITIVO"], ["unrated", "SIN CLASIFICACIÓN"], ["deathmatch", "DEATHMATCH"], ["spikerush", "SPIKE RUSH"], ["escalada", "ESCALADA"]];
const TIENDA_TAB: [VistaP, string][] = [["tienda", "COLECCIONES"], ["recargar", "RECARGAR"], ["canjear", "CANJEAR CÓDIGOS"], ["transacciones", "HISTORIAL DE COMPRAS"], ["inventario", "INVENTARIO"], ["soporte", "SOPORTE"]];
const TORNEOS_TAB: [VistaP, string][] = [["torneos", "TORNEOS"], ["partidos", "PARTIDOS"], ["ligas", "LIGAS"], ["copas", "COPAS"], ["agenda", "AGENDA"], ["eventos", "MIS EVENTOS"]];

/** Icono de la barra: el plateado de las láminas y, en la sección abierta, su versión en rojo. */
const ICONO_NAV: Partial<Record<VistaP, string>> = {
  resumen: "resumen", combate: "combate", agentes: "agentes", mapas: "mapas", armas: "armas", clasificacion: "clasificacion",
  historial: "historial", equipo: "equipo", directos: "directos", clips: "clips", torneos: "torneos", tienda: "tienda",
};
const ICONO_ACTIVO: Partial<Record<VistaP, string>> = {
  resumen: "t-resumen", combate: "t-combate", unrated: "t-combate", deathmatch: "t-combate", spikerush: "t-combate", escalada: "t-combate",
  armas: "t-armas", clasificacion: "t-clasificacion", historial: "t-historial", equipo: "t-equipo", directos: "t-directos",
  torneos: "t-torneos", partidos: "t-partidos", ligas: "t-ligas", copas: "t-copas", agenda: "t-agenda", eventos: "t-eventos",
  tienda: "t-tienda", recargar: "t-tienda", canjear: "t-tienda", transacciones: "t-transacciones", inventario: "t-inventario", soporte: "t-soporte",
};
function IconoNav({ id, activo, vista }: { id: VistaP; activo: boolean; vista: VistaP }) {
  const t = activo ? ICONO_ACTIVO[vista] || ICONO_ACTIVO[id] : undefined;
  return t ? <Ico n={t} className="vp-nav-tile" /> : <Ico n={ICONO_NAV[id] || "resumen"} className="vp-nav-img" />;
}
const EXTRAS: { id: Extra; label: string }[] = [
  { id: "historial", label: "Historial" },
  { id: "equipo", label: "Mi equipo" },
  { id: "directos", label: "Directos" },
  { id: "clips", label: "Clips" },
  { id: "torneos", label: "Torneos" },
  { id: "tienda", label: "Tienda" },
];
const ORDEN: Vista[] = ["resumen", "combate", "agentes", "mapas", "armas", "clasificacion"];
const MODOS = ["COMPETITIVO", "SIN CLASIFICACIÓN", "DEATHMATCH", "SPIKE RUSH", "ESCALADA"];

interface Props {
  token: string | null;
  jugadores: JugadorItem[];
  miNick: string;
  foto: string | null;
  insignias: number;
  insigniasCat: InsigniaCatalogItem[];
  misInsignias: string[];
  jugar: (() => void) | null;
  entrar: () => void;
  directos: DirectoItem[];
  verDirecto: (d: DirectoItem) => void;
  torneos: TorneoDesktopItem[];
  clips: ClipPortada[];
  espacioClipsMb: number;
  /** Vista de clips del launcher (reproductor, recientes, captura y voz). */
  vistaClips?: (filtro: string) => ReactNode;
  ir: (tab: "clips" | "planes" | "torneos" | "lfg") => void;
  menu: MenuAppProps;
  equipos: EquipoFaceitItem[];
  planes: PlanPortada[];
  pagar: (plan: PlanPortada, period: "mo" | "yr" | "one_time") => void;
  pagando: string | null;
  abrirIA: () => void;
}

const MAS = new Set(["unrated", "deathmatch", "spikerush", "escalada", "recargar", "canjear", "transacciones", "inventario", "soporte", "partidos", "ligas", "copas", "agenda", "eventos", "historial", "equipo"]);
const SUB_O_MAS = (x: string) => MAS.has(x);
function renderMas(x: Sub | "historial" | "equipo", d: DatosMas): ReactNode {
  switch (x) {
    case "unrated": case "deathmatch": case "spikerush": case "escalada": return <VistaModo key={x} modo={x} d={d} />;
    case "historial": return <VistaHistorial d={d} />;
    case "equipo": return <VistaEquipoNueva d={d} respaldo={<VistaEquipo d={d} />} />;
    case "recargar": return <VistaRecargarNueva d={d} />;
    case "canjear": return <VistaCanjear d={d} />;
    case "transacciones": return <VistaTransaccionesNueva d={d} />;
    case "inventario": return <VistaInventarioNueva d={d} />;
    case "soporte": return <VistaSoporteNueva d={d} />;
    case "partidos": return <VistaPartidos d={d} />;
    case "ligas": return <VistaLigas d={d} />;
    case "copas": return <VistaCopas d={d} />;
    case "agenda": return <VistaAgenda d={d} />;
    case "eventos": return <VistaEventosNueva d={d} />;
  }
}

const ERRORES_RIOT: Record<string, string> = {
  riot_no_configurado: "La conexión con Riot todavía no está activa en VANTS.",
  cuenta_en_uso: "Esa cuenta de Riot ya está conectada a otro perfil de VANTS.",
  estado_invalido: "El enlace caducó. Vuelve a intentarlo.",
  intercambio: "Riot no confirmó tu cuenta. Inténtalo de nuevo.",
  red_no_disponible: "Sin conexión. Inténtalo de nuevo.",
};

export function PaginaValorant({ token, jugadores, miNick, foto, insignias, insigniasCat, misInsignias, jugar, entrar, directos, verDirecto, torneos, clips, vistaClips, espacioClipsMb, ir, menu, equipos, planes, pagar, pagando, abrirIA }: Props) {
  const [vista, setVista] = useState<VistaP>("resumen");
  const [filtros, setFiltros] = useState<Record<string, string>>({ agentes: "Todos", armas: "Todas", clasificacion: "clasificacion", directos: "todos", clips: "todos", torneos: "todos", tienda: "colecciones" });
  const [v, setV] = useState<ProgresoValorant | null>(null);
  const [cargando, setCargando] = useState(false);

  const [riot, setRiot] = useState<EstadoRiot | null>(null);
  const [riotMsg, setRiotMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [conectando, setConectando] = useState(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    const cargar = async () => {
      setCargando(true);
      const [r, er] = await Promise.all([fetchProgresoValorant(token), estadoRiot(token)]);
      if (vivo) { setV(r); setRiot(er); setCargando(false); }
    };
    void cargar();
    const t = window.setInterval(() => void cargar(), 120_000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [token]);

  const conectar = async () => {
    if (!token) return;
    setConectando(true);
    setRiotMsg(null);
    const r = await conectarRiot(token);
    if (r.ok) {
      setRiotMsg({ ok: true, texto: `${r.riot ? r.riot + " conectado" : "Cuenta de Riot conectada"}. Importando tus partidas…` });
      await sincronizarRiot(token);
      const [p, er] = await Promise.all([fetchProgresoValorant(token), estadoRiot(token)]);
      setV(p);
      setRiot(er);
    } else if (r.error !== "cancelado") {
      setRiotMsg({ ok: false, texto: ERRORES_RIOT[r.error || ""] || "No se pudo conectar con Riot (" + (r.error || "error") + ")." });
    }
    setConectando(false);
  };

  const filtro = filtros[vista];
  const datos: DatosMas = {
    v, jugadores, miNick, foto, torneos, equipos, planes, pagar, pagando,
    insigniasCat, misInsignias, jugar, abrirIA, token, entrar,
    ir: (t) => (t === "legal" ? menu.ir("legal") : ir(t)), irVista: (x) => setVista(x as VistaP),
  };
  const ponerFiltro = (f: string) => setFiltros((x) => ({ ...x, [vista]: f }));
  const pestanas = (lista: [string, string][]) => (
    <div className="vp-tabs">
      {lista.map(([id, l]) => <button key={id} type="button" className={filtro === id ? "activo" : undefined} onClick={() => ponerFiltro(id)}>{l}</button>)}
    </div>
  );

  const grupo = PADRE[vista] || vista;
  const navTabs = (lista: [VistaP, string][]) => (
    <div className="vp-tabs">
      {lista.map(([id, l]) => <button key={id} type="button" className={vista === id ? "activo" : undefined} onClick={() => setVista(id)}>{l}</button>)}
    </div>
  );
  let barra: ReactNode;
  if (grupo === "combate" || vista === "resumen" || vista === "mapas" || vista === "historial") {
    barra = navTabs(MODOS_TAB);
  } else if (grupo === "tienda") {
    barra = navTabs(TIENDA_TAB);
  } else if (grupo === "torneos") {
    barra = navTabs(TORNEOS_TAB);
  } else if (vista === "equipo") {
    barra = <div className="vp-tabs"><button type="button" className="activo">MI EQUIPO</button><button type="button" onClick={() => ir("lfg")}>SCRIMS Y LFG</button></div>;
  } else if (vista === "agentes") {
    barra = (
      <>
        <div className="vp-titulo"><strong>AGENTES</strong><small>ROSTER // VALORANT</small></div>
        {pestanas(ROLES)}
      </>
    );
  } else if (vista === "armas") {
    barra = pestanas(CATEGORIAS);
  } else if (vista === "clasificacion") {
    barra = pestanas(PESTANAS_CLASIF);
  } else if (vista === "directos") {
    barra = pestanas([["todos", "TODOS LOS CANALES"], ["vivo", "EN VIVO"]]);
  } else if (vista === "clips") {
    barra = pestanas([["todos", "TODOS"], ["mis", "MIS CLIPS"], ["comunidad", "COMUNIDAD"]]);

  } else {
    barra = (
      <div className="vp-tabs">
        {MODOS.map((m, i) => (
          <button key={m} type="button" className={i === 0 ? "activo" : "apagado"} disabled={i !== 0} title={i === 0 ? undefined : "VantsTracker solo registra partidas competitivas"}>{m}</button>
        ))}
      </div>
    );
  }

  return (
    <div className="vp" data-testid="pagina-valorant">
      <nav className="vp-nav" aria-label="Secciones de VALORANT">
        <span className="vp-logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg></span>
        <div className="vp-nav-iconos">
          {ORDEN.map((id) => {
            const label = VISTAS.find((x) => x.id === id)?.label;
            return (
              <button key={id} type="button" className={"vp-nav-btn" + (grupo === id ? " activo" : "")} onClick={() => setVista(id)} title={label} aria-label={label} aria-current={grupo === id ? "page" : undefined}>
                <IconoNav id={id} activo={grupo === id} vista={vista} />
              </button>
            );
          })}
          <span className="vp-nav-sep" aria-hidden="true" />
          {EXTRAS.map(({ id, label }) => (
            <button key={id} type="button" className={"vp-nav-btn" + (grupo === id ? " activo" : "")} onClick={() => setVista(id)} title={label} aria-label={label} aria-current={grupo === id ? "page" : undefined}>
              <IconoNav id={id} activo={grupo === id} vista={vista} />
            </button>
          ))}
        </div>
        <div className="vp-nav-pie">
          {jugar && (
            <button type="button" className="vp-nav-btn vp-nav-jugar" onClick={jugar} title="Jugar VALORANT" aria-label="Jugar VALORANT">
              <svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M10 8l4 4-4 4M14 12H4" /></svg>
            </button>
          )}
          <AccesosPie p={menu} />
        </div>
      </nav>

      <div className="vp-cuerpo">
        <header className="vp-barra">
          <div className="vp-barra-izq">{barra}</div>
          <div className="vp-yo">
            <Campana token={token} irVista={(x) => setVista(x as VistaP)} />
            {v?.icono && <img src={v.icono} alt="" className="vp-yo-rango" />}
            <div>
              <strong>{v?.riot ? v.riot.split("#")[0] : miNick || "Invitado"}{v?.riot?.includes("#") && <em> #{v.riot.split("#")[1]}</em>}</strong>
              <small>{v?.tier ? `${v.tier}${v.rr != null ? ` · ${v.rr} RR` : ""}` : token ? "Sin rango" : "Sin sesión"}</small>
            </div>
            <button type="button" className="vp-yo-av" onClick={() => menu.ir("perfil")} title="Mi perfil" aria-label="Mi perfil">{foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : <img src="./brand/vants-mark.png" alt="" />}</button>
          </div>
        </header>

        {SUB_O_MAS(vista) ? renderMas(vista as Sub | "historial" | "equipo", datos)
        : vista === "directos" ? <VistaDirectos directos={directos} ver={verDirecto} filtro={filtro} />
                : vista === "clips" && vistaClips ? <div className="vp-clips-estudio">{vistaClips(filtro)}</div>
        : vista === "clips" ? <VistaClips clips={clips} filtro={filtro} irClipper={() => ir("clips")} espacioMb={espacioClipsMb} />
        : vista === "torneos" ? <VistaTorneos torneos={torneos} filtro="todos" crear={() => openInApp("https://vants.cc/torneos/crear")} />
        : vista === "tienda" ? <VistaTienda irPlanes={() => ir("planes")} />
        : <>
        {!token ? (
          <div className="vp-aviso">
            <div><strong>Inicia sesión para ver tu VALORANT</strong><p>Tus partidas, agentes, mapas y rango salen de tu cuenta de VANTS con tu Riot ID vinculado.</p></div>
            <button type="button" className="fc-btn-red" onClick={entrar}>Iniciar sesión</button>
          </div>
        ) : riot?.disponible && !riot.conectado ? (
          <div className="vp-aviso">
            <div>
              <strong>Conecta tu cuenta de Riot</strong>
              <p>Entra una vez con Riot y VANTS importará tus partidas: rango exacto, victorias, K/D, headshot %, agentes y mapas.</p>
              <p><b>Aviso de privacidad:</b> al conectar aceptas compartir tus datos de VALORANT con VANTS y tus estadísticas se verán en tu perfil de VANTS. Puedes desconectarla cuando quieras en vants.cc/riot.</p>
            </div>
            <div className="vp-aviso-botones">
              <button type="button" className="fc-btn-ghost" onClick={() => openInApp("https://vants.cc/riot")}>Cómo funciona</button>
              <button type="button" className="fc-btn-red" disabled={conectando} onClick={() => void conectar()} data-testid="conectar-riot">{conectando ? "Conectando…" : "Acepto y conecto"}</button>
            </div>
          </div>
        ) : riot?.conectado && v?.fuente !== "riot" ? (
          <div className="vp-aviso">
            <div><strong>Importando tus partidas de Riot</strong><p>{riot.riot} está conectado. Tus estadísticas aparecerán en unos minutos.</p></div>
            <button type="button" className="fc-btn-ghost" onClick={() => openInApp("https://vants.cc/riot")}>Gestionar</button>
          </div>
        ) : !cargando && v && !v.riot ? (
          <div className="vp-aviso">
            <div><strong>VALORANT sin vincular</strong><p>Vincula tu Riot ID en vants.cc para ver tu rango, RR y tus partidas. Agentes, armas y mapas ya los puedes ver.</p></div>
            <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular Riot ID</button>
          </div>
        ) : null}
        {riotMsg && <p className={"vx-canje-aviso" + (riotMsg.ok ? " ok" : "")} role="status">{riotMsg.texto}</p>}

        <PanelValorant
          v={v}
          cargando={cargando}
          propio
          jugadores={jugadores}
          miNick={miNick}
          insignias={insignias}
          insigniasCat={insigniasCat}
          misInsignias={misInsignias}
          jugar={jugar}
          vista={vista as Vista}
          filtro={filtro}
          irA={setVista}
          sinPestanas
        />
        </>}
      </div>
    </div>
  );
}
