import { useEffect, useMemo, useState } from "react";
import type { JugadorItem, PartidaValo, ProgresoValorant } from "../lib/vantsApi";
import { CATEGORIAS_ARMA, cargarCatalogo, clave, type AgenteCat, type Catalogo } from "../lib/valorantCatalogo";

/**
 * Panel de VALORANT del perfil (diseño tipo tracker) con pestañas:
 * Resumen · Combate · Agentes · Armas · Mapas · Clasificación y logros.
 * Las cifras del jugador salen de /int/progreso (VantsTracker); agentes, armas y mapas,
 * del catálogo público de valorant-api.com. Nada de lo que se muestra es inventado:
 * lo que no tiene datos lo dice.
 */

export type Vista = "resumen" | "combate" | "agentes" | "armas" | "mapas" | "clasificacion";
export const VISTAS: { id: Vista; label: string }[] = [
  { id: "resumen", label: "RESUMEN" },
  { id: "combate", label: "COMBATE" },
  { id: "agentes", label: "AGENTES" },
  { id: "armas", label: "ARMAS" },
  { id: "mapas", label: "MAPAS" },
  { id: "clasificacion", label: "CLASIFICACIÓN Y LOGROS" },
];

interface Resumen { nombre: string; partidas: number; victorias: number; kills: number; muertes: number; asistencias: number; acs: number[] }

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;

function agrupar(partidas: PartidaValo[], campo: "agente" | "mapa"): Resumen[] {
  const m = new Map<string, Resumen>();
  for (const p of partidas) {
    const k = p[campo];
    if (!k) continue;
    const a = m.get(clave(k)) || { nombre: k, partidas: 0, victorias: 0, kills: 0, muertes: 0, asistencias: 0, acs: [] };
    a.partidas++; if (p.victoria) a.victorias++;
    a.kills += p.kills; a.muertes += p.muertes; a.asistencias += p.asistencias;
    if (p.acs != null) a.acs.push(p.acs);
    m.set(clave(k), a);
  }
  return [...m.values()].sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias);
}

function Anillo({ valor, etiqueta = "Victorias", color = "#1fd3a4", texto }: { valor: number | null; etiqueta?: string; color?: string; texto?: string }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className="vd-anillo">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="vd-anillo-fondo" />
        <circle cx="42" cy="42" r={r} className="vd-anillo-valor" style={{ stroke: color }} strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div><small>{etiqueta}</small><strong>{texto ?? num(valor, 1, "%")}</strong></div>
    </div>
  );
}

function Img({ src, alt = "", className, texto }: { src?: string | null; alt?: string; className: string; texto: string }) {
  const [fallo, setFallo] = useState(false);
  if (src && !fallo) return <img className={className} src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFallo(true)} />;
  return <span className={className + " vd-sin-arte"} aria-hidden="true">{texto.slice(0, 2).toUpperCase()}</span>;
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="vd-vacio">{children}</p>;
}

interface Props {
  v: ProgresoValorant | null;
  cargando: boolean;
  propio: boolean;
  /** Jugadores de VANTS para la clasificación (ordenados por XP). */
  jugadores?: JugadorItem[];
  miNick?: string;
  insignias?: number;
  /** Abre VALORANT desde la biblioteca del launcher (null fuera de VANTS PC). */
  jugar?: (() => void) | null;
  /** Sección controlada desde fuera (página VALORANT con menú de iconos). */
  vista?: Vista;
  /** Oculta la barra de pestañas de arriba (la página tiene su propio menú). */
  sinPestanas?: boolean;
}

export function PanelValorant({ v, cargando, propio, jugadores = [], miNick = "", insignias = 0, jugar = null, vista: vistaFuera, sinPestanas = false }: Props) {
  const [vistaPropia, setVista] = useState<Vista>("resumen");
  const vista = vistaFuera ?? vistaPropia;
  const [cat, setCat] = useState<Catalogo>({ agentes: [], armas: [], mapas: [] });
  useEffect(() => { void cargarCatalogo().then(setCat); }, []);

  const partidas: PartidaValo[] = v?.partidas || [];
  const porAgente = useMemo(() => agrupar(partidas, "agente"), [partidas]);
  const porMapa = useMemo(() => agrupar(partidas, "mapa"), [partidas]);
  const agenteCat = useMemo(() => new Map(cat.agentes.map((a) => [clave(a.nombre), a])), [cat.agentes]);

  const s = v?.stats || {};
  const tot = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, a: t.a + p.asistencias, w: t.w + (p.victoria ? 1 : 0) }), { k: 0, d: 0, a: 0, w: 0 });
  const acsLista = partidas.map((p) => p.acs).filter((x): x is number => x != null);
  const acsMedio = media(acsLista);
  const competitivas = v?.competitivas ?? null;
  const victorias = v?.victorias ?? null;
  const winRate = competitivas && victorias != null ? pct(victorias, competitivas) : pct(tot.w, partidas.length);
  const ganadas = victorias ?? tot.w;
  const perdidas = competitivas != null && victorias != null ? competitivas - victorias : partidas.length - tot.w;
  const kd = s.kd ?? (tot.d ? tot.k / tot.d : null);
  const sinPartidas = propio ? (cargando ? "Cargando tus partidas…" : "Sin partidas recientes. Usa /stats general en el Discord de VANTS para refrescarlas.") : "Las partidas solo se ven en el perfil propio.";
  const arte = (nombre: string | null) => (nombre ? agenteCat.get(clave(nombre)) : undefined);

  return (
    <div className="vd">
      {!sinPestanas && <div className="vd-modos" role="tablist" aria-label="Secciones de VALORANT">
        {VISTAS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={vista === x.id} className={"vd-modo" + (vista === x.id ? " activo" : "")} onClick={() => setVista(x.id)}>
            {x.label}
          </button>
        ))}
        <span className="vd-modo-info">{v?.riot || ""}{v?.region ? ` · ${v.region.toUpperCase()}` : ""}</span>
      </div>}

      {vista === "resumen" && (
        <VistaResumen
          {...{ v, porAgente, arte, partidas, sinPartidas, winRate, ganadas, perdidas, kd, acsMedio, tot, s, cargando }}
        />
      )}
      {vista === "combate" && (
        <VistaCombate {...{ v, partidas, arte, sinPartidas, kd, acsLista, acsMedio, s, jugar }} />
      )}
      {vista === "agentes" && <VistaAgentes agentes={cat.agentes} porAgente={porAgente} />}
      {vista === "armas" && <VistaArmas armas={cat.armas} />}
      {vista === "mapas" && <VistaMapas mapas={cat.mapas} porMapa={porMapa} />}
      {vista === "clasificacion" && <VistaClasificacion {...{ v, jugadores, miNick, insignias }} />}
    </div>
  );
}

/* ───────────── Resumen ───────────── */
function VistaResumen(p: {
  v: ProgresoValorant | null; porAgente: Resumen[]; arte: (n: string | null) => AgenteCat | undefined; partidas: PartidaValo[]; sinPartidas: string;
  winRate: number | null; ganadas: number; perdidas: number; kd: number | null; acsMedio: number | null;
  tot: { k: number; d: number; a: number; w: number }; s: Record<string, number | null>; cargando: boolean;
}) {
  const top = p.porAgente[0];
  const otros = p.porAgente.slice(1, 3);
  return (
    <div className="vd-grid">
      <section className="vd-card vd-top">
        <div className="vd-top-txt">
          <small className="vd-eti">Agente principal</small>
          {top ? (
            <>
              <h3 className="vd-top-nombre">{top.nombre.toUpperCase()} <span>{top.partidas} partidas recientes</span></h3>
              <div className="vd-top-cifras">
                <div><small>% victorias</small><strong>{num(pct(top.victorias, top.partidas), 1, "%")}</strong></div>
                <div><small>K/D</small><strong>{num(top.muertes ? top.kills / top.muertes : null, 2)}</strong></div>
                <div><small>ACS medio</small><strong>{num(media(top.acs), 0)}</strong></div>
              </div>
            </>
          ) : (
            <Vacio>{p.cargando ? "Cargando tus partidas…" : "Juega competitivas para ver tu agente principal."}</Vacio>
          )}
        </div>
        {top && <Img className="vd-retrato" src={p.arte(top.nombre)?.retrato} texto={top.nombre} />}
      </section>

      <div className="vd-otros">
        {[0, 1].map((i) => {
          const a = otros[i];
          return (
            <section key={i} className={"vd-card vd-agente" + (i === 1 ? " alt" : "")}>
              {a ? (
                <>
                  <div>
                    <h4>{a.nombre.toUpperCase()}</h4>
                    <small>% victorias</small>
                    <strong>{num(pct(a.victorias, a.partidas), 1, "%")}</strong>
                  </div>
                  <Img className="vd-retrato" src={p.arte(a.nombre)?.retrato} texto={a.nombre} />
                </>
              ) : (
                <Vacio>—</Vacio>
              )}
            </section>
          );
        })}
      </div>

      <section className="vd-card vd-ultimas">
        <div className="vd-card-cab"><h3>Últimas partidas</h3></div>
        {p.partidas.length === 0 ? <Vacio>{p.sinPartidas}</Vacio> : <ListaPartidas partidas={p.partidas.slice(0, 10)} arte={p.arte} />}
      </section>

      <section className="vd-card vd-resumen">
        <div className="vd-card-cab"><h3>Resumen competitivo</h3><span className="vd-pill">{p.v?.region ? p.v.region.toUpperCase() : "TEMPORADA"}</span></div>
        <div className="vd-resumen-top">
          <Anillo valor={p.winRate} />
          <div className="vd-wl gana"><strong>{num(p.ganadas)}</strong> VICTORIAS</div>
          <div className="vd-wl pierde"><strong>{num(p.perdidas)}</strong> DERROTAS</div>
        </div>
        <div className="vd-kpis">
          {[
            ["Kills", num(p.tot.k)],
            ["% headshot", num(p.s.hs, 0, "%")],
            ["Muertes", num(p.tot.d)],
            ["K/D", num(p.kd, 2)],
            ["Asistencias", num(p.tot.a)],
            ["ACS medio", num(p.acsMedio, 0)],
          ].map(([k, val]) => (
            <div key={k}><small>{k}</small><strong>{val}</strong></div>
          ))}
        </div>
      </section>

      <section className="vd-card vd-rango">
        <small className="vd-eti">Rango</small>
        {p.v?.icono ? <img src={p.v.icono} alt="" /> : <span className="vd-rango-sin" aria-hidden="true" />}
        <strong>{(p.v?.tier || "Sin rango").toUpperCase()}</strong>
        {p.v?.rr != null && <span>{p.v.rr} RR</span>}
      </section>
      <section className="vd-card vd-pico">
        <small className="vd-eti">Rango máximo</small>
        <strong>{(p.v?.pico || "—").toUpperCase()}</strong>
        <span>Logros {p.v?.logros ? `${p.v.logros.conseguidos}/${p.v.logros.total}` : "—"}</span>
      </section>
    </div>
  );
}

function ListaPartidas({ partidas, arte }: { partidas: PartidaValo[]; arte: (n: string | null) => AgenteCat | undefined }) {
  return (
    <ul className="vd-lista-partidas">
      {partidas.map((p, i) => (
        <li key={i} className={p.victoria ? "gana" : "pierde"}>
          <Img className="vd-ico-agente" src={arte(p.agente)?.icono} texto={p.agente || "?"} />
          <div className="vd-ult-mapa"><strong>{(p.mapa || "—").toUpperCase()}</strong><span>{p.marcador || (p.victoria ? "Victoria" : "Derrota")}</span></div>
          <div className="vd-ult-kda"><small>K / D / A</small><strong>{p.kills} / {p.muertes} / {p.asistencias}</strong></div>
          {p.acs != null && <div className="vd-ult-acs"><small>ACS</small><strong>{p.acs}</strong></div>}
        </li>
      ))}
    </ul>
  );
}

/* ───────────── Combate ───────────── */
function Linea({ valores }: { valores: number[] }) {
  if (valores.length < 2) return null;
  const w = 220, h = 70, min = Math.min(...valores), max = Math.max(...valores), rango = max - min || 1;
  // Las partidas llegan de la más reciente a la más antigua: se dibujan en orden cronológico.
  const pts = [...valores].reverse().map((y, i, l) => `${(i / (l.length - 1)) * w},${h - ((y - min) / rango) * (h - 10) - 5}`).join(" ");
  return (
    <svg className="vd-linea" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-label="ACS de tus últimas partidas">
      <polyline points={pts} />
    </svg>
  );
}

function VistaCombate(p: {
  v: ProgresoValorant | null; partidas: PartidaValo[]; arte: (n: string | null) => AgenteCat | undefined; sinPartidas: string;
  kd: number | null; acsLista: number[]; acsMedio: number | null; s: Record<string, number | null>; jugar: (() => void) | null;
}) {
  const mejor = p.partidas.reduce<PartidaValo | null>((m, x) => (x.acs != null && (!m || (m.acs ?? 0) < x.acs) ? x : m), null);
  const racha = (() => { let n = 0; for (const x of p.partidas) { if (x.victoria) n++; else break; } return n; })();
  return (
    <div className="vd-combate">
      <div className="vd-combate-izq">
        <section className="vd-card vd-cmb-over">
          <div className="vd-card-cab"><h3>Resumen de combate</h3><span className="vd-pill">ÚLTIMAS {p.partidas.length || 0}</span></div>
          <div className="vd-cmb-kpis">
            <div><small>ACS medio</small><strong>{num(p.acsMedio, 0)}</strong></div>
            <div><small>K/D</small><strong>{num(p.kd, 2)}</strong></div>
            <div><small>% headshot</small><strong>{num(p.s.hs, 1, "%")}</strong></div>
            <div><small>Mejor ACS</small><strong>{num(mejor?.acs ?? null)}</strong></div>
            <div><small>Racha de victorias</small><strong>{racha}</strong></div>
            <div className="vd-cmb-graf"><small>ACS por partida</small><Linea valores={p.acsLista} /></div>
          </div>
        </section>
        <section className="vd-card vd-cmb-modos">
          <div className="vd-card-cab"><h3>Modo de juego</h3></div>
          <div className="vd-cmb-modos-fila">
            <div className="vd-cmb-modo activo">
              {p.v?.icono ? <img src={p.v.icono} alt="" /> : <span className="vd-rango-sin" />}
              <div><strong>COMPETITIVO</strong><small>{p.v?.tier || "Sin rango"}{p.v?.rr != null ? ` · ${p.v.rr} RR` : ""}</small></div>
              <i aria-hidden="true" />
            </div>
            <p className="vd-nota">VantsTracker registra solo partidas competitivas; Sin clasificación, Deathmatch y Spike Rush no se guardan.</p>
            {p.jugar ? (
              <button type="button" className="vd-jugar" onClick={p.jugar}>
                <strong>JUGAR VALORANT</strong>
                <small>Abre el juego desde tu biblioteca de VANTS PC</small>
              </button>
            ) : (
              <p className="vd-nota">Abre VALORANT desde VANTS PC para jugar desde aquí.</p>
            )}
          </div>
        </section>
      </div>
      <section className="vd-card vd-cmb-cartas">
        <div className="vd-card-cab"><h3>Partidas</h3><span className="vd-pill">RECIENTES</span></div>
        {p.partidas.length === 0 ? (
          <Vacio>{p.sinPartidas}</Vacio>
        ) : (
          <ul>
            {p.partidas.map((x, i) => (
              <li key={i} className={x.victoria ? "gana" : "pierde"}>
                <div className="vd-carta-res"><strong>{x.victoria ? "VICTORIA" : "DERROTA"}</strong><small>{x.marcador || "—"}</small><small>{(x.mapa || "").toUpperCase()}</small></div>
                <Img className="vd-ico-agente lg" src={p.arte(x.agente)?.icono} texto={x.agente || "?"} />
                <div className="vd-ult-kda"><small>K / D / A</small><strong>{x.kills} / {x.muertes} / {x.asistencias}</strong></div>
                <div className="vd-ult-acs"><small>ACS</small><strong>{x.acs ?? "—"}</strong></div>
                {mejor === x && <span className="vd-mvp">MEJOR PARTIDA</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ───────────── Agentes ───────────── */
const ROLES: [string, string][] = [["Todos", "TODOS"], ["Duelista", "DUELISTAS"], ["Iniciador", "INICIADORES"], ["Controlador", "CONTROLADORES"], ["Centinela", "CENTINELAS"]];

function VistaAgentes({ agentes, porAgente }: { agentes: AgenteCat[]; porAgente: Resumen[] }) {
  const [rol, setRol] = useState("Todos");
  const [sel, setSel] = useState<string | null>(null);
  const mio = useMemo(() => new Map(porAgente.map((a) => [clave(a.nombre), a])), [porAgente]);
  const lista = agentes.filter((a) => rol === "Todos" || clave(a.rol).startsWith(clave(rol)));
  const elegido = agentes.find((a) => a.nombre === sel) || (porAgente[0] && agentes.find((a) => clave(a.nombre) === clave(porAgente[0].nombre))) || agentes[0];
  if (!agentes.length) return <section className="vd-card"><Vacio>Cargando agentes…</Vacio></section>;
  const st = elegido ? mio.get(clave(elegido.nombre)) : undefined;
  return (
    <div className="vd-agentes">
      <section className="vd-card vd-ag-lista">
        <div className="vd-filtros">
          {ROLES.map(([r, label]) => (
            <button key={r} type="button" className={rol === r ? "activo" : undefined} onClick={() => setRol(r)}>{label}</button>
          ))}
        </div>
        <div className="vd-ag-grid">
          {lista.map((a) => {
            const m = mio.get(clave(a.nombre));
            return (
              <button key={a.nombre} type="button" className={"vd-ag-carta" + (elegido?.nombre === a.nombre ? " activo" : "")} onClick={() => setSel(a.nombre)}>
                <Img className="vd-ag-busto" src={a.busto} texto={a.nombre} />
                {m && <span className="vd-ag-jugado">{m.partidas} P</span>}
                <span className="vd-ag-txt"><strong>{a.nombre.toUpperCase()}</strong><small>{a.rol}</small></span>
              </button>
            );
          })}
        </div>
      </section>
      {elegido && (
        <section className="vd-card vd-ag-detalle">
          <Img className="vd-retrato" src={elegido.retrato} texto={elegido.nombre} />
          <div className="vd-ag-det-txt">
            <h3 className="vd-top-nombre">{elegido.nombre.toUpperCase()}</h3>
            <small className="vd-ag-rol">{elegido.rol.toUpperCase()}</small>
            <small className="vd-eti">Habilidades</small>
            <div className="vd-habs">
              {elegido.habilidades.map((h) => (
                <div key={h.slot + h.nombre} className="vd-hab" title={h.descripcion}>
                  <Img className="vd-hab-ico" src={h.icono} texto={h.slot} />
                  <span className="vd-hab-slot">{h.slot}</span>
                  <small>{h.nombre}</small>
                </div>
              ))}
            </div>
            <small className="vd-eti">Tus estadísticas</small>
            {st ? (
              <div className="vd-ag-stats">
                <Anillo valor={pct(st.victorias, st.partidas)} />
                <div><small>K/D</small><strong>{num(st.muertes ? st.kills / st.muertes : null, 2)}</strong></div>
                <div><small>ACS medio</small><strong>{num(media(st.acs), 0)}</strong></div>
                <div><small>Partidas</small><strong>{st.partidas}</strong></div>
                <div className="vd-ag-barra">
                  <span className="gana" style={{ flex: st.victorias || 0.0001 }} />
                  <span className="pierde" style={{ flex: st.partidas - st.victorias || 0.0001 }} />
                </div>
                <div className="vd-ag-wl"><span className="gana">{st.victorias} V</span><span className="pierde">{st.partidas - st.victorias} D</span></div>
              </div>
            ) : (
              <Vacio>No jugaste con {elegido.nombre} en tus partidas recientes.</Vacio>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

/* ───────────── Armas ───────────── */
function VistaArmas({ armas }: { armas: Catalogo["armas"] }) {
  const [categoria, setCategoria] = useState("Todas");
  const [sel, setSel] = useState("Vandal");
  if (!armas.length) return <section className="vd-card"><Vacio>Cargando armas…</Vacio></section>;
  const orden = Object.keys(CATEGORIAS_ARMA);
  const lista = armas
    .filter((a) => categoria === "Todas" || a.categoria === categoria)
    .sort((a, b) => orden.indexOf(a.categoria) - orden.indexOf(b.categoria) || (a.coste ?? 0) - (b.coste ?? 0));
  const elegida = armas.find((a) => a.nombre === sel) || lista[0];
  return (
    <div className="vd-armas">
      <section className="vd-card vd-ar-detalle">
        <div className="vd-ar-det-txt">
          <small className="vd-eti">{CATEGORIAS_ARMA[elegida.categoria] || elegida.categoria}</small>
          <h3 className="vd-top-nombre">{elegida.nombre.toUpperCase()}</h3>
          <div className="vd-top-cifras">
            <div><small>Precio (créditos)</small><strong>{num(elegida.coste)}</strong></div>
            <div><small>Cadencia</small><strong>{num(elegida.cadencia, 2, "/s")}</strong></div>
            <div><small>Cargador</small><strong>{num(elegida.cargador)}</strong></div>
            <div><small>Recarga</small><strong>{num(elegida.recarga, 2, " s")}</strong></div>
          </div>
        </div>
        <Img className="vd-ar-img" src={elegida.icono} texto={elegida.nombre} />
      </section>
      <section className="vd-card vd-ar-danos">
        <div className="vd-card-cab"><h3>Daño por distancia</h3></div>
        {elegida.danos.length ? (
          <table>
            <thead><tr><th>Distancia</th><th>Cabeza</th><th>Cuerpo</th><th>Piernas</th></tr></thead>
            <tbody>
              {elegida.danos.map((d) => (
                <tr key={d.desde}><td>{d.desde}–{d.hasta} m</td><td>{num(d.cabeza)}</td><td>{num(d.cuerpo)}</td><td>{num(d.piernas)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Vacio>Arma cuerpo a cuerpo: sin tabla de daño por distancia.</Vacio>
        )}
        <p className="vd-nota">Datos oficiales del arma. Tus kills por arma no los registra VantsTracker.</p>
      </section>
      <section className="vd-card vd-ar-lista">
        <div className="vd-filtros">
          {["Todas", ...orden].map((c) => (
            <button key={c} type="button" className={categoria === c ? "activo" : undefined} onClick={() => setCategoria(c)}>{(c === "Todas" ? "Todas" : CATEGORIAS_ARMA[c]).toUpperCase()}</button>
          ))}
        </div>
        <div className="vd-ar-grid">
          {lista.map((a) => (
            <button key={a.nombre} type="button" className={"vd-ar-carta" + (elegida.nombre === a.nombre ? " activo" : "")} onClick={() => setSel(a.nombre)}>
              <span className="vd-ar-cab"><strong>{a.nombre.toUpperCase()}</strong>{a.coste != null && <small>{a.coste.toLocaleString("es-VE")} CR</small>}</span>
              <Img className="vd-ar-mini" src={a.icono} texto={a.nombre} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ───────────── Mapas ───────────── */
function VistaMapas({ mapas, porMapa }: { mapas: Catalogo["mapas"]; porMapa: Resumen[] }) {
  const mio = useMemo(() => new Map(porMapa.map((m) => [clave(m.nombre), m])), [porMapa]);
  const [sel, setSel] = useState<string | null>(null);
  if (!mapas.length) return <section className="vd-card"><Vacio>Cargando mapas…</Vacio></section>;
  const elegido = mapas.find((m) => m.nombre === sel) || mapas.find((m) => clave(m.nombre) === clave(porMapa[0]?.nombre || "")) || mapas[0];
  const st = mio.get(clave(elegido.nombre));
  const jugados = mapas.filter((m) => mio.has(clave(m.nombre))).length;
  const mejor = [...porMapa].filter((m) => m.partidas >= 1).sort((a, b) => (pct(b.victorias, b.partidas) ?? 0) - (pct(a.victorias, a.partidas) ?? 0))[0];
  return (
    <div className="vd-mapas">
      <section className="vd-card vd-mp-grid-caja">
        <div className="vd-card-cab"><h3>Mapas de competitivo</h3><span className="vd-pill">JUGADOS {jugados} / {mapas.length}</span></div>
        <div className="vd-mp-grid">
          {mapas.map((m) => {
            const r = mio.get(clave(m.nombre));
            return (
              <button key={m.nombre} type="button" className={"vd-mp-carta" + (elegido.nombre === m.nombre ? " activo" : "")} onClick={() => setSel(m.nombre)}>
                <Img className="vd-mp-img" src={m.icono} texto={m.nombre} />
                <span className="vd-mp-txt">
                  <strong>{m.nombre.toUpperCase()}</strong>
                  <small>{r ? `${r.victorias}V · ${r.partidas - r.victorias}D · ${num(pct(r.victorias, r.partidas), 0, "%")}` : "Sin partidas recientes"}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="vd-card vd-mp-detalle">
        <Img className="vd-mp-splash" src={elegido.splash} texto={elegido.nombre} />
        <div className="vd-mp-det-txt">
          <small className="vd-eti">Mapa</small>
          <h3 className="vd-top-nombre">{elegido.nombre.toUpperCase()}</h3>
          {elegido.coordenadas && <small className="vd-ag-rol">{elegido.coordenadas}</small>}
          {elegido.descripcion && <p className="vd-mp-desc">{elegido.descripcion}</p>}
          <small className="vd-eti">Tus partidas aquí</small>
          {st ? (
            <div className="vd-kpis">
              <div><small>% victorias</small><strong>{num(pct(st.victorias, st.partidas), 1, "%")}</strong></div>
              <div><small>Victorias / derrotas</small><strong>{st.victorias} / {st.partidas - st.victorias}</strong></div>
              <div><small>K/D</small><strong>{num(st.muertes ? st.kills / st.muertes : null, 2)}</strong></div>
              <div><small>ACS medio</small><strong>{num(media(st.acs), 0)}</strong></div>
            </div>
          ) : (
            <Vacio>No jugaste {elegido.nombre} en tus partidas recientes.</Vacio>
          )}
          {mejor && <p className="vd-nota">Tu mejor mapa reciente: <strong>{mejor.nombre}</strong> ({num(pct(mejor.victorias, mejor.partidas), 0, "%")} de victorias).</p>}
        </div>
      </section>
    </div>
  );
}

/* ───────────── Clasificación y logros ───────────── */
function VistaClasificacion({ v, jugadores, miNick, insignias }: { v: ProgresoValorant | null; jugadores: JugadorItem[]; miNick: string; insignias: number }) {
  const orden = [...jugadores].sort((a, b) => b.xp - a.xp);
  const miPos = orden.findIndex((j) => clave(j.nick) === clave(miNick));
  const podio = orden.slice(0, 3);
  const filas = orden.slice(0, 12);
  const logros = v?.logros;
  return (
    <div className="vd-clasif">
      <div className="vd-clasif-izq">
        <section className="vd-card">
          <div className="vd-card-cab"><h3>Logros de VALORANT</h3></div>
          {logros && logros.total > 0 ? (
            <div className="vd-logros">
              <Anillo valor={pct(logros.conseguidos, logros.total)} etiqueta="Hecho" color="#2bb3ff" texto={num(pct(logros.conseguidos, logros.total), 0, "%")} />
              <div><strong className="vd-logros-n">{logros.conseguidos} <span>/ {logros.total}</span></strong><small>Logros de VantsTracker conseguidos</small></div>
            </div>
          ) : (
            <Vacio>Sin logros registrados todavía.</Vacio>
          )}
        </section>
        <section className="vd-card">
          <div className="vd-card-cab"><h3>Insignias VANTS</h3></div>
          <div className="vd-logros">
            <strong className="vd-logros-n">{insignias}</strong>
            <small>Insignias desbloqueadas. Las ves en la pestaña Insignias de tu perfil.</small>
          </div>
        </section>
        <section className="vd-card">
          <div className="vd-card-cab"><h3>Tu posición</h3></div>
          {miPos >= 0 ? (
            <div className="vd-logros"><strong className="vd-logros-n">#{miPos + 1}</strong><small>de {orden.length} jugadores de VANTS por XP</small></div>
          ) : (
            <Vacio>Todavía no apareces en la clasificación de VANTS.</Vacio>
          )}
        </section>
      </div>
      <section className="vd-card vd-tabla">
        <div className="vd-card-cab"><h3>Clasificación VANTS</h3><span className="vd-pill">POR XP</span></div>
        {orden.length === 0 ? (
          <Vacio>Cargando jugadores…</Vacio>
        ) : (
          <>
            <div className="vd-podio">
              {[1, 0, 2].map((i) => podio[i] && (
                <div key={podio[i].pid} className={"vd-podio-p p" + (i + 1)}>
                  <Img className="vd-podio-av" src={podio[i].avatar} texto={podio[i].nick} />
                  <div><strong>{podio[i].nick}</strong><small>{podio[i].xp.toLocaleString("es-VE")} XP</small></div>
                  <span className="vd-podio-n">#{i + 1}</span>
                </div>
              ))}
            </div>
            <table>
              <thead><tr><th>#</th><th>Jugador</th><th>Nivel</th><th>ELO</th><th>XP</th></tr></thead>
              <tbody>
                {filas.map((j, i) => (
                  <tr key={j.pid} className={(i < 3 ? "top" + (i + 1) : "") + (i === miPos ? " yo" : "")}>
                    <td>#{i + 1}</td>
                    <td><span className="vd-tabla-j"><Img className="vd-tabla-av" src={j.avatar} texto={j.nick} />{j.nick}{j.fundador && <em>FUNDADOR</em>}</span></td>
                    <td>{j.nivel ?? "—"}</td>
                    <td>{j.elo ?? "—"}</td>
                    <td>{j.xp.toLocaleString("es-VE")}</td>
                  </tr>
                ))}
                {miPos >= 12 && (
                  <tr className="yo">
                    <td>#{miPos + 1}</td>
                    <td><span className="vd-tabla-j"><Img className="vd-tabla-av" src={orden[miPos].avatar} texto={orden[miPos].nick} />{orden[miPos].nick}</span></td>
                    <td>{orden[miPos].nivel ?? "—"}</td>
                    <td>{orden[miPos].elo ?? "—"}</td>
                    <td>{orden[miPos].xp.toLocaleString("es-VE")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  );
}
