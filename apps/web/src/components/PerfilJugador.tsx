import { useEffect, useState, type ReactNode } from "react";
import { EmblemaRango } from "./EmblemaRango";
import { IconChevronLeft, IconClapper, IconExternal, IconGear, IconPlay, IconStar } from "./CarbonIcons";
import { rangoDeXp } from "../lib/rangos";
import {
  fetchProgresoValorant,
  fetchYoFaceit,
  openInApp,
  type ClipComunidadItem,
  type PerfilPublicoData,
  type ProgresoValorant,
  type YoFaceit,
} from "../lib/vantsApi";

/**
 * Perfil del jugador en VANTS PC, ordenado como el perfil de FACEIT:
 * columna izquierda con la ficha (avatar, rango, cuentas, historial, insignias) y a la derecha
 * las pestañas Juegos · Insignias · Clips · Configuración. Todo lo del jugador vive aquí,
 * también sus estadísticas reales de CS2 (FACEIT) y VALORANT (VantsTracker).
 */

export type PestanaPerfil = "juegos" | "insignias" | "clips" | "configuracion";
type JuegoPerfil = "cs2" | "valorant" | "fortnite";

const JUEGOS: { id: JuegoPerfil; corto: string; nombre: string }[] = [
  { id: "cs2", corto: "CS2", nombre: "CS2" },
  { id: "valorant", corto: "VAL", nombre: "VALORANT" },
  { id: "fortnite", corto: "FN", nombre: "Fortnite" },
];

const fmt = (n: number | null | undefined, dec = 0, suf = "") =>
  n == null || Number.isNaN(n) ? "—" : (dec ? n.toFixed(dec) : String(Math.round(n))) + suf;

function fechaDesde(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("es-VE", { day: "numeric", month: "short", year: "numeric" });
}

function IconVerificado({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 1.5l2.6 1.9 3.2-.2 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.2z" />
      <path d="M8 12.2l2.7 2.6L16.2 9" fill="none" stroke="#0b0b0f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCompartir({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  );
}

function IconLapiz({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" strokeLinejoin="round" />
    </svg>
  );
}

type FilaPartida = { victoria: boolean; marcador: string; kda: string; extra: string; mapa: string; url?: string | null };

function TablaPartidas({ filas, vacio }: { filas: FilaPartida[]; vacio: string }) {
  if (!filas.length) return <div className="pj-vacio">{vacio}</div>;
  return (
    <div className="pj-tabla" role="table" aria-label="Partidos recientes">
      <div className="pj-tabla-cab" role="row">
        <span role="columnheader">Resultado</span>
        <span role="columnheader">Marcador</span>
        <span role="columnheader">K/D/A</span>
        <span role="columnheader">Rendimiento</span>
        <span role="columnheader">Mapa</span>
      </div>
      {filas.map((f, i) => (
        <button
          key={i}
          type="button"
          role="row"
          className={"pj-fila" + (f.victoria ? " gana" : " pierde")}
          onClick={f.url ? () => openInApp(f.url!) : undefined}
          disabled={!f.url}
        >
          <span role="cell"><b className={"pj-wl" + (f.victoria ? " w" : " l")}>{f.victoria ? "W" : "L"}</b></span>
          <span role="cell" className="pj-marcador">{f.marcador}</span>
          <span role="cell">{f.kda}</span>
          <span role="cell">{f.extra}</span>
          <span role="cell">{f.mapa}</span>
        </button>
      ))}
    </div>
  );
}

function Temporada({ titulo, sub, cifras, enlace }: { titulo: string; sub: string; cifras: [string, string][]; enlace?: { txt: string; url: string } }) {
  return (
    <div className="pj-temp">
      <div className="pj-temp-txt">
        <span className="pj-temp-sub">{sub}</span>
        <strong>{titulo}</strong>
      </div>
      <div className="pj-temp-cifras">
        {cifras.map(([v, l]) => (
          <span key={l}><b>{v}</b> {l}</span>
        ))}
      </div>
      {enlace && (
        <button type="button" className="pj-link" onClick={() => openInApp(enlace.url)}>
          {enlace.txt} <IconExternal size={12} />
        </button>
      )}
    </div>
  );
}

function Rendimiento({ kpis, racha }: { kpis: [string, string][]; racha: boolean[] }) {
  const w = racha.filter(Boolean).length;
  return (
    <section className="pj-caja">
      <div className="pj-caja-cab">
        <h3>Rendimiento reciente</h3>
        {racha.length > 0 && (
          <span className="pj-wl-res">
            <b className="pj-wl w">W</b> {w} <span>/</span> <b className="pj-wl l">L</b> {racha.length - w}
          </span>
        )}
      </div>
      <div className="pj-kpis">
        {kpis.map(([l, v]) => (
          <div key={l} className="pj-kpi"><span>{l}</span><strong>{v}</strong></div>
        ))}
      </div>
      {racha.length > 0 && (
        <div className="pj-racha" aria-label="Últimas partidas">
          {racha.map((g, i) => <i key={i} className={g ? "w" : "l"} />)}
        </div>
      )}
    </section>
  );
}

export function PerfilJugador({
  juegoPedido = null,
  perfil,
  propio,
  token,
  nombreSesion,
  fotoSesion,
  correoSesion,
  insigniasDesbloqueadas,
  clips,
  pestana,
  cambiarPestana,
  insignias,
  configuracion,
  volver,
  avisar,
}: {
  perfil: PerfilPublicoData | null;
  /** Es el perfil del jugador con sesión (no el de otro jugador). */
  propio: boolean;
  token: string | null;
  nombreSesion: string | null;
  fotoSesion: string | null;
  correoSesion: string | null;
  insigniasDesbloqueadas: number;
  clips: ClipComunidadItem[];
  pestana: PestanaPerfil;
  cambiarPestana: (p: PestanaPerfil) => void;
  /** Juego que pide el lateral (selector de juego → «Estadísticas de …»). */
  juegoPedido?: { id: JuegoPerfil } | null;
  /** Vitrina de insignias (la pinta App con su estado). */
  insignias: ReactNode;
  /** Ajustes de VANTS PC (solo en el perfil propio dentro del launcher). */
  configuracion: ReactNode | null;
  /** Volver al perfil propio cuando se mira el de otro jugador. */
  volver: (() => void) | null;
  avisar: (msg: string) => void;
}) {
  const [juego, setJuego] = useState<JuegoPerfil>(juegoPedido?.id || (perfil?.faceit || !perfil?.valorant?.riot ? "cs2" : "valorant"));
  // El lateral puede pedir un juego concreto (selector de juego → «Estadísticas de …»).
  useEffect(() => { if (juegoPedido) setJuego(juegoPedido.id); }, [juegoPedido]);
  const [menuJuego, setMenuJuego] = useState(false);
  const [yo, setYo] = useState<YoFaceit | null>(null);
  const [valo, setValo] = useState<ProgresoValorant | null>(null);
  const [cargando, setCargando] = useState(false);

  // Estadísticas reales del jugador con sesión (las mismas APIs que VANTS Track).
  useEffect(() => {
    if (!propio || !token) {
      setYo(null);
      setValo(null);
      return;
    }
    let vivo = true;
    const cargar = async () => {
      setCargando(true);
      const [a, b] = await Promise.all([fetchYoFaceit(token), fetchProgresoValorant(token)]);
      if (!vivo) return;
      setYo(a);
      setValo(b);
      setCargando(false);
    };
    void cargar();
    const t = setInterval(() => void cargar(), 120_000);
    return () => { vivo = false; clearInterval(t); };
  }, [propio, token]);

  const nick = perfil?.nick || nombreSesion || "Jugador VANTS";
  const avatar = perfil?.avatar || (propio ? fotoSesion : null);
  const xp = perfil?.xp ?? 0;
  const rango = rangoDeXp(xp);
  const desde = fechaDesde(perfil?.desde ?? null);
  const verificado = Boolean(perfil?.sello || perfil?.fundador || perfil?.faceit);
  const misClips = clips.filter((c) => (c.autor || "").toLowerCase() === nick.toLowerCase());

  const faceitJug = yo?.faceit?.jugador;
  const cs2Partidas = yo?.faceit?.estadisticas?.partidas ?? perfil?.faceit?.partidas ?? null;
  const valoPartidas = valo?.competitivas ?? null;
  const fnPartidas = perfil?.fortnite?.stats?.partidas ?? null;

  const compartir = () => {
    const url = perfil?.pid ? `https://vants.cc/u/${perfil.pid}` : "https://vants.cc/perfil";
    void navigator.clipboard?.writeText(url).then(
      () => avisar("Enlace de tu perfil copiado."),
      () => avisar(url),
    );
  };

  const juegoActual = JUEGOS.find((j) => j.id === juego) || JUEGOS[0];

  let contenidoJuego: ReactNode;
  if (juego === "cs2") {
    const est = yo?.faceit?.estadisticas;
    const f = perfil?.faceit;
    const vinculado = Boolean(faceitJug || f);
    contenidoJuego = !vinculado ? (
      <div className="pj-caja pj-sin">
        <strong>CS2 · FACEIT sin vincular</strong>
        <p>{propio ? "Vincula tu cuenta de FACEIT en vants.cc para ver tu nivel, ELO y tus partidas." : "Este jugador todavía no vinculó FACEIT."}</p>
        {propio && <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular FACEIT</button>}
      </div>
    ) : (
      <>
        <section className="pj-caja">
          <Temporada
            sub={`FACEIT${faceitJug?.region ? " · " + faceitJug.region : ""}`}
            titulo={faceitJug?.nickname || f?.nick || nick}
            cifras={[
              [fmt(faceitJug?.elo ?? f?.elo), "ELO"],
              [fmt(faceitJug?.nivel ?? f?.nivel), "Nivel"],
              [fmt(est?.partidas ?? f?.partidas), "Partidas"],
              [fmt(est?.winrate ?? f?.winrate, 0, "%"), "Porcentaje ganado"],
            ]}
            enlace={faceitJug?.url || f?.url ? { txt: "Ver en FACEIT", url: (faceitJug?.url || f?.url)! } : undefined}
          />
        </section>
        <Rendimiento
          kpis={[
            ["K/D", fmt(est?.kd ?? f?.kd, 2)],
            ["HS", fmt(est?.hs, 0, "%")],
            ["ADR", fmt(est?.adr, 1)],
            ["Racha", fmt(est?.racha)],
          ]}
          racha={est?.recientes || []}
        />
        <section className="pj-caja">
          <div className="pj-caja-cab"><h3>Partidos recientes</h3></div>
          <TablaPartidas
            vacio={propio ? (cargando ? "Cargando tus partidas…" : "Sin partidas recientes en FACEIT.") : "Las partidas solo se ven en el perfil propio."}
            filas={(yo?.faceit?.partidas || []).map((p) => ({
              victoria: p.victoria,
              marcador: p.marcador || "—",
              kda: p.kills != null ? `${p.kills} kills` : "—",
              extra: [p.kd != null ? `K/D ${p.kd}` : null, p.adr != null ? `ADR ${p.adr}` : null].filter(Boolean).join(" · ") || "—",
              mapa: p.mapa || "—",
              url: p.url,
            }))}
          />
        </section>
      </>
    );
  } else if (juego === "valorant") {
    const v = valo;
    const pv = perfil?.valorant;
    const vinculado = Boolean(v?.riot || pv?.riot);
    const s = v?.stats || {};
    contenidoJuego = !vinculado ? (
      <div className="pj-caja pj-sin">
        <strong>VALORANT sin vincular</strong>
        <p>{propio ? "Vincula tu Riot ID en vants.cc para ver tu rango, RR y tus partidas." : "Este jugador todavía no vinculó su Riot ID."}</p>
        {propio && <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular Riot ID</button>}
      </div>
    ) : (
      <>
        <section className="pj-caja">
          <Temporada
            sub={`VALORANT${v?.region ? " · " + v.region.toUpperCase() : ""}`}
            titulo={v?.riot || pv?.riot || nick}
            cifras={[
              [v?.tier || pv?.tier || "Sin rango", "Rango"],
              [fmt(v?.rr ?? pv?.rr), "RR"],
              [fmt(v?.competitivas), "Competitivas"],
              [v?.pico || pv?.pico || "—", "Pico"],
            ]}
            enlace={{ txt: "Ver en VANTS Track", url: "https://vants.cc/track/valorant" }}
          />
        </section>
        <Rendimiento
          kpis={[
            ["K/D", fmt(s.kd, 2)],
            ["HS", fmt(s.hs, 0, "%")],
            ["Logros", v?.logros ? `${v.logros.conseguidos}/${v.logros.total}` : "—"],
            ["Victorias", fmt(v?.victorias)],
          ]}
          racha={(v?.partidas || []).map((p) => p.victoria)}
        />
        <section className="pj-caja">
          <div className="pj-caja-cab"><h3>Partidos recientes</h3></div>
          <TablaPartidas
            vacio={propio ? (cargando ? "Cargando tus partidas…" : "Sin partidas recientes. Usa /stats general en el Discord de VANTS para refrescarlas.") : "Las partidas solo se ven en el perfil propio."}
            filas={(v?.partidas || []).map((p) => ({
              victoria: p.victoria,
              marcador: p.marcador || "—",
              kda: `${p.kills} / ${p.muertes} / ${p.asistencias}`,
              extra: [p.agente, p.acs != null ? `ACS ${p.acs}` : null].filter(Boolean).join(" · ") || "—",
              mapa: p.mapa || "—",
            }))}
          />
        </section>
      </>
    );
  } else {
    const fn = perfil?.fortnite;
    contenidoJuego = !fn?.nombre ? (
      <div className="pj-caja pj-sin">
        <strong>Fortnite sin vincular</strong>
        <p>{propio ? "Vincula tu cuenta de Epic Games en vants.cc para ver tus victorias y tu K/D." : "Este jugador todavía no vinculó Epic Games."}</p>
        {propio && <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular Epic Games</button>}
      </div>
    ) : (
      <section className="pj-caja">
        <Temporada
          sub="FORTNITE · EPIC GAMES"
          titulo={fn.nombre}
          cifras={[
            [fmt(fn.stats?.victorias), "Victorias"],
            [fmt(fn.stats?.kd, 2), "K/D"],
            [fmt(fn.stats?.partidas), "Partidas"],
          ]}
          enlace={{ txt: "Ver en VANTS Track", url: "https://vants.cc/track/fortnite" }}
        />
      </section>
    );
  }

  const pestanas: { id: PestanaPerfil; label: string; nuevo?: boolean }[] = [
    { id: "juegos", label: "Juegos" },
    { id: "insignias", label: "Insignias" },
    { id: "clips", label: "Clips" },
    ...(configuracion ? [{ id: "configuracion" as const, label: "Configuración", nuevo: true }] : []),
  ];
  const actual = pestanas.some((x) => x.id === pestana) ? pestana : "juegos";

  return (
    <div className="pj" data-testid="perfil-jugador">
      {/* ── Columna izquierda: ficha del jugador ── */}
      <aside className="pj-lado">
        <div className="pj-ficha">
          {volver && (
            <button type="button" className="pj-volver" onClick={volver}>
              <IconChevronLeft size={13} /> Mi perfil
            </button>
          )}
          <div className="pj-ficha-marco" style={perfil?.banner ? { backgroundImage: `linear-gradient(180deg, rgba(10,10,14,0.35), #0e0e13 92%), url(${perfil.banner})` } : undefined}>
            <span className="pj-avatar">
              {avatar ? <img src={avatar} alt="" /> : <img src="./brand/vants-mark.png" alt="" className="logo" />}
            </span>
            <h1 className="pj-nick">
              {nick}
              {verificado && <span className="pj-verif" title="Jugador verificado"><IconVerificado /></span>}
            </h1>
            <div className="pj-tags">
              {perfil?.sello && <span className="pj-tag rojo">{perfil.sello}</span>}
              {perfil?.fundador && <span className="pj-tag oro">Fundador VANTS</span>}
            </div>
          </div>
          <div className="pj-acciones">
            {propio && (
              <button type="button" onClick={() => openInApp("https://vants.cc/perfil")}>
                <IconLapiz /> Editar perfil
              </button>
            )}
            <button type="button" onClick={compartir}>
              <IconCompartir /> Compartir
            </button>
          </div>
        </div>

        <div className="pj-bloque pj-rango">
          <EmblemaRango code={rango.actual.code} size={48} />
          <div className="pj-rango-txt">
            <span>Rango VANTS</span>
            <strong style={{ color: rango.actual.color }}>{rango.actual.nombre}</strong>
            <div className="pj-xp" title={rango.siguiente ? `${Math.round(rango.progreso * 100)}% a ${rango.siguiente.nombre}` : "Rango máximo"}>
              <i style={{ width: Math.max(4, Math.round(rango.progreso * 100)) + "%", background: rango.actual.color }} />
            </div>
            <small>{xp.toLocaleString("es-VE")} XP{rango.siguiente ? ` · siguiente: ${rango.siguiente.nombre}` : ""}</small>
          </div>
        </div>

        <div className="pj-info">
          {desde && <strong>Miembro desde {desde}</strong>}
          {propio && correoSesion && <span className="pj-muted">{correoSesion}</span>}
          <div className="pj-cuentas">
            {perfil?.faceit && (
              <button type="button" onClick={() => openInApp(perfil.faceit!.url)}>FACEIT · {perfil.faceit.nick} <IconExternal size={11} /></button>
            )}
            {perfil?.valorant?.riot && <span>Riot ID · {perfil.valorant.riot}</span>}
            {perfil?.fortnite?.nombre && <span>Epic · {perfil.fortnite.nombre}</span>}
            {!perfil?.faceit && !perfil?.valorant?.riot && !perfil?.fortnite?.nombre && (
              <span className="pj-muted">{propio ? "Aún no vinculaste cuentas de juego." : `No sabemos nada sobre ${nick}.`}</span>
            )}
          </div>
        </div>

        <div className="pj-bloque">
          <h3 className="pj-h3">Historial de partidas</h3>
          <div className="pj-hist">
            {[
              { id: "cs2" as const, corto: "CS2", n: cs2Partidas },
              { id: "valorant" as const, corto: "VAL", n: valoPartidas },
              { id: "fortnite" as const, corto: "FN", n: fnPartidas },
            ]
              .filter((g) => g.n != null)
              .map((g) => (
                <button key={g.id} type="button" className="pj-hist-fila" onClick={() => { setJuego(g.id); cambiarPestana("juegos"); }}>
                  <span className="pj-juego-ico">{g.corto}</span>
                  <span><strong>{JUEGOS.find((j) => j.id === g.id)?.nombre}</strong><small>{g.n} partidas</small></span>
                </button>
              ))}
            {cs2Partidas == null && valoPartidas == null && fnPartidas == null && <span className="pj-muted">Sin partidas registradas.</span>}
          </div>
        </div>

        <div className="pj-bloque">
          <h3 className="pj-h3">Insignias ({insigniasDesbloqueadas})</h3>
          <button type="button" className="pj-link" onClick={() => cambiarPestana("insignias")}>Ver vitrina de insignias ›</button>
        </div>
      </aside>

      {/* ── Columna derecha: pestañas ── */}
      <div className="pj-main">
        <nav className="pj-tabs" role="tablist" aria-label="Secciones del perfil">
          {pestanas.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={actual === x.id}
              className={actual === x.id ? "activo" : undefined}
              onClick={() => cambiarPestana(x.id)}
            >
              {x.label}
              {x.nuevo && <span className="pj-nuevo">Nuevo</span>}
            </button>
          ))}
        </nav>

        {actual === "juegos" && (
          <div className="pj-juegos">
            <div className="pj-subbar">
              <div className="pj-sel">
                <button type="button" className="pj-sel-btn" aria-expanded={menuJuego} onClick={() => setMenuJuego((v) => !v)}>
                  <span className="pj-juego-ico">{juegoActual.corto}</span>
                  <span>{juegoActual.nombre}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                {menuJuego && (
                  <div className="pj-sel-menu" role="listbox">
                    {JUEGOS.map((j) => (
                      <button key={j.id} type="button" role="option" aria-selected={j.id === juego} onClick={() => { setJuego(j.id); setMenuJuego(false); }}>
                        <span className="pj-juego-ico sm">{j.corto}</span> {j.nombre}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="pj-sub-activo">Resumen</span>
              <button type="button" className="pj-sub" onClick={() => openInApp(`https://vants.cc/track/${juego}`)}>Historial completo <IconExternal size={11} /></button>
              <button type="button" className="pj-sub" onClick={() => openInApp("https://vants.cc/torneos")}>Torneos <IconExternal size={11} /></button>
            </div>
            {contenidoJuego}

            <section className="pj-caja">
              <div className="pj-caja-cab">
                <h3>Destacados</h3>
                <button type="button" className="pj-link" onClick={() => cambiarPestana("clips")}>Ver todos los clips ›</button>
              </div>
              <Clips lista={misClips.slice(0, 5)} propio={propio} />
            </section>
          </div>
        )}

        {actual === "insignias" && <div className="pj-insignias">{insignias}</div>}

        {actual === "clips" && (
          <section className="pj-caja">
            <div className="pj-caja-cab">
              <h3><IconClapper size={15} /> Clips de {nick}</h3>
            </div>
            <Clips lista={misClips} propio={propio} />
          </section>
        )}

        {actual === "configuracion" && configuracion && (
          <div className="pj-config">
            <div className="pj-caja pj-config-cab">
              <IconGear size={16} />
              <div>
                <strong>Configuración</strong>
                <p>Ajustes de VANTS PC en este equipo. Para tu cuenta, banner y cuentas vinculadas usa <button type="button" className="pj-link" onClick={() => openInApp("https://vants.cc/perfil")}>vants.cc/perfil</button>.</p>
              </div>
            </div>
            {configuracion}
          </div>
        )}
      </div>
    </div>
  );
}

function Clips({ lista, propio }: { lista: ClipComunidadItem[]; propio: boolean }) {
  if (!lista.length) {
    return (
      <div className="pj-vacio">
        {propio ? "Aún no tienes clips publicados. Graba tu jugada con F8 en VANTS Clipper." : "Este jugador aún no publicó clips."}
      </div>
    );
  }
  return (
    <div className="pj-clips">
      {lista.map((c) => (
        <button key={c.id} type="button" className="pj-clip" onClick={() => openInApp(c.url)} title={c.titulo}>
          {c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : <span className="pj-clip-sin"><IconStar size={22} /></span>}
          <span className="pj-clip-scrim" />
          <span className="pj-clip-t">{c.titulo}</span>
          <span className="pj-clip-j">{(c.juego || "VANTS").toUpperCase()}</span>
          <span className="pj-clip-play"><IconPlay size={16} /></span>
        </button>
      ))}
    </div>
  );
}

