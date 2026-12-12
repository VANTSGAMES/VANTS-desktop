import { useEffect, useState, type ReactNode } from "react";
import { Ico } from "./Ico";
import {
  cobrarBonoDiario, fetchBracket, fichaEquipoVants, leerRecompensas, misEquiposVants, misInscripciones, openInApp, resumenCreditos,
  type FichaMiembroVants, type InscripcionVants, type LlaveBracket, type MiEquipoVants, type RecompensasVants, type ResumenCreditosVants,
} from "../lib/vantsApi";
import { Img, Kpi, Titulo, Vacio, fmt, iniciales, useCatalogo, type DatosMas } from "./PortadaMas";
import "../portadaNuevas.css";

/**
 * Pantallas nuevas de la portada, al nivel de las de vants.cc:
 * Inventario (créditos, bono diario, recompensas e insignias), Mis eventos
 * (tus inscripciones de verdad) y Mi equipo (tu equipo VANTS y su plantilla).
 * Solo datos reales; sin sesión se pide entrar.
 */

const DIAS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const RAREZA: Record<string, string> = { common: "Común", rare: "Rara", epic: "Épica", legendary: "Legendaria", mythic: "Mítica" };
const fechaDb = (s: string | null | undefined) => { if (!s) return null; const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z"); return isNaN(d.getTime()) ? null : d; };
const ms = (s: string | null | undefined) => fechaDb(s)?.getTime() ?? NaN;
const fechaCorta = (s: string | null) => { const d = fechaDb(s); return d ? d.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).toUpperCase() : "POR ANUNCIAR"; };
function hace(d: Date | null, ahora: number) {
  if (!d) return "";
  const m = Math.round((ahora - d.getTime()) / 60000);
  return m < 60 ? `hace ${Math.max(1, m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
}
const falta = (t: number) => { const s = Math.max(0, Math.floor(t / 1000)); const d = Math.floor(s / 86400); return d > 0 ? `${d}d ${String(Math.floor((s % 86400) / 3600)).padStart(2, "0")}h` : `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`; };

function useAhora(cada = 30_000) {
  const [a, setA] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setA(Date.now()), cada); return () => clearInterval(t); }, [cada]);
  return a;
}
function useArte(nombre: string) {
  const cat = useCatalogo();
  return cat?.agentes.find((a) => a.nombre === nombre)?.retrato || null;
}
function SinSesion({ t, d }: { t: string; d: DatosMas }) {
  return (
    <div className="vx vx-mas">
      <Titulo t={t} pill="INICIA SESIÓN" />
      <section className="vx-card"><Vacio t="Entra con tu cuenta VANTS" p="Esta pantalla usa los datos de tu cuenta."><button type="button" className="vx-jugar vx-mas-jugar" onClick={d.entrar}><strong><Ico n="espadas" className="vi-btn" />ENTRAR</strong><small>Google, Discord o correo</small></button></Vacio></section>
    </div>
  );
}

/* ───────────── Inventario y recompensas ───────────── */
export function VistaInventarioNueva({ d }: { d: DatosMas }) {
  const ahora = useAhora();
  const arte = useArte("Killjoy");
  const [c, setC] = useState<ResumenCreditosVants | null>(null);
  const [rec, setRec] = useState<RecompensasVants | null>(null);
  const [cargado, setCargado] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const token = d.token;
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    void Promise.all([resumenCreditos(token), leerRecompensas(token)]).then(([a, b]) => { if (vivo) { setC(a); setRec(b); setCargado(true); } });
    return () => { vivo = false; };
  }, [token]);
  if (!token) return <SinSesion t="INVENTARIO Y RECOMPENSAS" d={d} />;

  const cat = d.insigniasCat;
  const mias = cat.filter((b) => d.misInsignias.includes(b.code));
  const pct = cat.length ? (mias.length / cat.length) * 100 : null;
  const peso: Record<string, number> = { mythic: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
  const sello = [...mias].sort((a, b) => (peso[b.rareza] || 0) - (peso[a.rareza] || 0))[0] || null;
  const bloqueadas = cat.filter((b) => !d.misInsignias.includes(b.code)).sort((a, b) => (peso[a.rareza] || 0) - (peso[b.rareza] || 0));

  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const semana = Array.from({ length: 7 }, (_, k) => { const x = new Date(hoy); x.setDate(hoy.getDate() - 6 + k); return x; });
  const porDia = semana.map((x) => (c?.movimientos || []).filter((m) => m.delta > 0 && fechaDb(m.creado)?.toDateString() === x.toDateString()).reduce((a, m) => a + m.delta, 0));
  const maxDia = Math.max(1, ...porDia);
  const prox = c ? new Date(c.proximo_bono.en).getTime() : NaN;

  // Recompensas cobradas: las seguidas del mismo tipo se juntan («Clip publicado ×3»).
  const ganadas: { texto: string; creditos: number; creado: string; n: number; motivo: string }[] = [];
  for (const g of rec?.ganadas || []) {
    const u = ganadas[ganadas.length - 1];
    if (u && u.motivo === g.motivo) { u.n += 1; u.creditos += Number(g.creditos) || 0; } else ganadas.push({ texto: g.texto, creditos: Number(g.creditos) || 0, creado: g.creado, n: 1, motivo: g.motivo });
  }

  async function cobrar() {
    if (!token || cobrando) return;
    setCobrando(true);
    const r = await cobrarBonoDiario(token);
    setAviso(!r ? "No se pudo cobrar el bono. Inténtalo en unos minutos." : r.concedido ? `+${r.abonado ?? 0} créditos · racha de ${r.racha ?? 1} ${(r.racha ?? 1) === 1 ? "día" : "días"}` : "El bono de hoy ya estaba cobrado.");
    setC(await resumenCreditos(token));
    setCobrando(false);
  }

  const items: { k: string; e: string; cl: string; n: string; s: string; r: string }[] = [
    ...(c && (c.plan.activo || c.plan.owner) ? [{ k: "plan", e: "ACTIVO AHORA", cl: "vivo", n: "PLAN " + c.plan.nombre.toUpperCase(), s: c.plan.owner ? "Acceso total, sin caducidad" : c.plan.recurrente ? "Renovación automática" : "Plan vigente", r: c.plan.dias_restantes != null ? `${c.plan.dias_restantes} d` : "∞" }] : []),
    ...ganadas.slice(0, 3).map((g, i) => ({ k: "g" + i, e: "RECLAMADO", cl: "ok", n: (g.n > 1 ? `${g.texto} ×${g.n}` : g.texto).toUpperCase(), s: `+${fmt(g.creditos)} créditos · obtenido`, r: hace(fechaDb(g.creado), ahora) })),
    ...(c && !c.ilimitado ? [{ k: "bono", e: c.bono_hoy ? "PRÓXIMO" : "DISPONIBLE", cl: "prox", n: "BONO DIARIO", s: `+${fmt(c.proximo_bono.creditos)} créditos${c.racha > 1 ? ` · racha de ${c.racha} días` : ""}`, r: c.bono_hoy && !isNaN(prox) ? "En " + falta(prox - ahora) : "Hoy" }] : []),
    ...bloqueadas.slice(0, 2).map((b) => ({ k: b.code, e: "BLOQUEADA", cl: "lock", n: b.nombre.toUpperCase(), s: `Rareza ${(RAREZA[b.rareza] || b.rareza).toLowerCase()} · ${b.requisito || b.descripcion || ""}`, r: "" })),
  ];

  return (
    <div className="vx vx-mas vn">
      <Titulo t="INVENTARIO Y RECOMPENSAS" pill={c ? `PLAN ${c.plan.nombre.toUpperCase()} · ${c.ilimitado ? "CRÉDITOS ILIMITADOS" : `${fmt(c.saldo)} CRÉDITOS`}` : "TU COLECCIÓN VANTS"} />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe vn-heroe">
            <div className="vx-mas-heroe-txt">
              <div className="vx-cab"><h3>RESUMEN DEL INVENTARIO</h3></div>
              <div className="vx-mas-kpis">
                <Kpi k="Insignias" v={cat.length ? `${mias.length}/${cat.length}` : "—"} />
                <Kpi k="Colección" v={pct == null ? "—" : `${fmt(pct, 1)}%`} />
                <Kpi k="Racha de bono" v={c ? `${c.racha} ${c.racha === 1 ? "DÍA" : "DÍAS"}` : "—"} />
              </div>
              <div className="vn-fila">
                <div className="vx-kpi caja vn-barras" aria-label="Créditos ganados en 7 días">
                  {semana.map((x, k) => <span key={k} className={porDia[k] ? "con" : ""} style={{ height: `${Math.max(6, (porDia[k] / maxDia) * 100)}%` }} title={`${DIAS[x.getDay()]}: +${porDia[k]}`} />)}
                </div>
                <div className="vx-kpi caja"><small>Saldo de créditos</small><strong>{c ? (c.ilimitado ? "∞" : fmt(c.saldo)) : "—"}</strong>{c && !c.ilimitado && <span className="vn-barra"><i style={{ width: `${Math.min(100, c.porcentaje)}%` }} /></span>}</div>
                <div className="vx-kpi caja"><small>Ganado en 7 días</small><strong>+{fmt(porDia.reduce((a, b) => a + b, 0))}</strong><div className="vn-dias">{semana.map((x, k) => <span key={k}>{DIAS[x.getDay()]}</span>)}</div></div>
              </div>
            </div>
            {arte && <img src={arte} alt="" className="vx-mas-heroe-arte" />}
            <Ico n="cofre" className="vn-arte-cofre inv" />
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>EQUIPADO Y TEMPORIZADORES</h3></div>
            <div className="vn-equipo">
              <div className="vn-eq vn-sello" style={{ ["--c" as string]: sello?.color || "#8d949e" }}><Ico n="medalla" className="vn-eq-img" /><small>SELLO DEL PERFIL</small><strong>{sello ? sello.nombre.toUpperCase() : "SIN SELLO"}</strong><em className={sello ? "ok" : ""}>{sello ? "EQUIPADO" : "CONSIGUE TU PRIMERA INSIGNIA"}</em>{sello && <i className="vn-sello-ico">{sello.code.slice(0, 2)}</i>}</div>
              <button type="button" className="vn-eq" onClick={() => d.irVista("recargar")}><Ico n="escudo-cruz" className="vn-eq-img" /><small>PLAN</small><strong>{c ? c.plan.nombre.toUpperCase() : "—"}</strong><em className={c && (c.plan.activo || c.plan.owner) ? "ok" : ""}>{!c ? "—" : c.plan.owner ? "PERMANENTE" : c.plan.activo ? (c.plan.dias_restantes != null ? `QUEDAN ${c.plan.dias_restantes} DÍAS` : "ACTIVO") : "GRATUITO"}</em></button>
              <button type="button" className="vn-eq" onClick={() => d.irVista("transacciones")}><Ico n="credito" className="vn-eq-img" /><small>DESCUENTO EN CRÉDITOS</small><strong>{!c ? "—" : c.ilimitado ? "ILIMITADOS" : `-${c.descuento_creditos}%`}</strong><em className={c && c.descuento_creditos > 0 ? "ok" : ""}>{c && c.descuento_creditos > 0 ? "ACTIVO" : "MEJORA TU PLAN"}</em></button>
              <button type="button" className="vx-jugar vx-mas-jugar vn-cta" disabled={!c || c.bono_hoy || c.ilimitado || cobrando} onClick={cobrar}>
                <strong><Ico n="espadas" className="vi-btn" />{c?.ilimitado ? "CRÉDITOS ILIMITADOS" : c?.bono_hoy ? "BONO DE HOY COBRADO" : "COBRAR BONO DIARIO"}</strong>
                <small>{aviso || (!c ? (cargado ? "Sin datos de créditos" : "Cargando…") : c.ilimitado ? "Tu cuenta no gasta créditos" : c.bono_hoy ? `Próximo bono en ${falta(prox - ahora)} · +${fmt(c.proximo_bono.creditos)}` : `+${fmt(c.proximo_bono.creditos)} créditos · 1 listo`)}</small>
              </button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CALENDARIO DE RECOMPENSAS</h3><span className="vx-link-gris">Últimas y próximas</span></div>
          {!cargado ? <p className="vx-vacio">Cargando…</p> : items.length ? (
            <ul className="vn-lista">{items.map((it) => <li key={it.k} className={it.cl}><span><em>{it.e}</em><strong>{it.n}</strong><small>{it.s}</small></span><b>{it.r}</b></li>)}</ul>
          ) : <p className="vx-vacio">Aún no has ganado recompensas. Inscribe a tu equipo en un torneo o publica un clip.</p>}
          {!!rec?.premios?.length && <p className="vx-nota">Ganas créditos con: {rec.premios.map((p) => `${p.texto} (+${p.creditos})`).join(" · ")}.</p>}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Mis eventos (tus inscripciones) ───────────── */
function etiqueta(i: InscripcionVants, ahora: number) {
  if (i.status === "rechazado") return { t: "RECHAZADA", c: "lock" };
  if (i.estado === "ongoing" || i.estado === "live") return { t: "EN CURSO", c: "vivo" };
  if (["finished", "archive", "completed"].includes(i.estado || "")) return { t: "FINALIZADO", c: "fin" };
  const t = ms(i.starts_at);
  if (!isNaN(t) && t > ahora && t - ahora < 86400_000) return { t: "EMPIEZA HOY", c: "vivo" };
  return i.status === "confirmado" ? { t: "INSCRITO", c: "ok" } : { t: "PENDIENTE", c: "prox" };
}

export function VistaEventosNueva({ d }: { d: DatosMas }) {
  const ahora = useAhora(1000);
  const arte = useArte("Yoru");
  const [ins, setIns] = useState<InscripcionVants[] | null>(null);
  const token = d.token;
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    void misInscripciones(token).then((x) => { if (vivo) setIns(x ?? []); });
    return () => { vivo = false; };
  }, [token]);
  if (!token) return <SinSesion t="MIS EVENTOS" d={d} />;

  const lista = ins || [];
  const activas = lista.filter((i) => i.status !== "rechazado" && !["finished", "archive", "completed"].includes(i.estado || ""));
  const orden = activas.slice().sort((a, b) => ((a.estado === "ongoing" ? -1 : 0) - (b.estado === "ongoing" ? -1 : 0)) || ((isNaN(ms(a.starts_at)) ? Infinity : ms(a.starts_at)) - (isNaN(ms(b.starts_at)) ? Infinity : ms(b.starts_at))));
  const dest = orden[0] || null;
  const torneo = dest ? d.torneos.find((t) => t.slug === dest.slug) : null;
  const inicio = dest ? ms(dest.starts_at) : NaN;
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 7 }, (_, k) => { const x = new Date(hoy); x.setDate(hoy.getDate() + k); return x; });
  const delDia = (x: Date) => activas.filter((i) => fechaDb(i.starts_at)?.toDateString() === x.toDateString());

  return (
    <div className="vx vx-mas vn">
      <Titulo t="MIS EVENTOS" pill={`INSCRITOS Y PRÓXIMOS · ${activas.length} ${activas.length === 1 ? "EVENTO" : "EVENTOS"}`} />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe vn-heroe cian">
            <div className="vx-mas-heroe-txt">
              <div className="vx-cab"><h3>PRÓXIMO EVENTO</h3></div>
              {ins == null ? <p className="vx-vacio">Cargando…</p> : dest ? (
                <>
                  <small className="vn-sub">{(dest.game_slug || "").toUpperCase()}{torneo?.formato ? ` · ${torneo.formato.toUpperCase()}` : ""}</small>
                  <button type="button" className="vn-titulo" onClick={() => openInApp("https://vants.cc/torneos/" + dest.slug)}>{(dest.torneo || dest.slug).toUpperCase()}</button>
                  <div className="vx-mas-kpis vn-kpis4">
                    <Kpi k="Fecha" v={fechaCorta(dest.starts_at)} />
                    <Kpi k="Tu equipo" v={`${dest.name}${dest.tag ? ` [${dest.tag}]` : ""}`.toUpperCase()} />
                    <Kpi k="Estado" v={<span className={dest.status === "confirmado" ? "vn-ok" : "vn-pend"}>{dest.status === "confirmado" ? "CONFIRMADO" : "PENDIENTE"}</span>} />
                    <Kpi k="Cuenta atrás" v={dest.estado === "ongoing" ? "EN CURSO" : !isNaN(inicio) && inicio > ahora ? falta(inicio - ahora) : "—"} />
                  </div>
                </>
              ) : (
                <Vacio t="Aún no estás inscrito en ningún evento" p="Inscribe a tu equipo en un torneo o en una copa de la comunidad y lo verás aquí con su fecha y estado.">
                  <button type="button" className="vx-jugar vx-mas-jugar" onClick={() => d.irVista("torneos")}><strong><Ico n="espadas" className="vi-btn" />DESCUBRIR TORNEOS</strong><small>Torneos y copas abiertos</small></button>
                </Vacio>
              )}
            </div>
            {arte && <img src={arte} alt="" className="vx-mas-heroe-arte" />}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>CALENDARIO DE LA SEMANA</h3><span className="vx-link-gris">{hoy.toLocaleDateString("es-ES", { month: "long" }).toUpperCase()}</span></div>
            <div className="vx-mas-semana">
              {dias.map((x, k) => { const ev = delDia(x); return <div key={k} className={(k === 0 ? "hoy " : "") + (ev.length ? "con" : "")} title={ev.map((i) => i.torneo || i.slug).join(", ")}><small>{DIAS[x.getDay()]}</small><strong>{x.getDate()}</strong><i>{ev.map((i) => <b key={i.id} />)}</i></div>; })}
            </div>
            <div className="vn-chips">
              {orden.slice(0, 2).map((i, k) => <button key={i.id} type="button" className={"vn-chip c" + k} onClick={() => openInApp("https://vants.cc/torneos/" + i.slug)}><strong>{(i.torneo || i.slug).toUpperCase()}</strong><small>{i.status === "confirmado" ? "Equipo inscrito" : "Inscripción pendiente"}</small></button>)}
              {!orden.length && <p className="vx-vacio">Sin eventos esta semana.</p>}
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>MIS INSCRIPCIONES</h3><span className="vx-link-gris">{lista.length} en total</span></div>
          {ins == null ? <p className="vx-vacio">Cargando…</p> : lista.length ? (
            <ul className="vn-lista">
              {lista.slice(0, 8).map((i) => { const e = etiqueta(i, ahora); return (
                <li key={i.id} className={e.c}><Ico n={i.estado === "finished" ? "copa-plata" : "cuadro"} className="vn-li-ico" /><span><em>{e.t}</em><strong>{(i.torneo || i.slug).toUpperCase()}</strong><small>{i.name}{i.tag ? ` [${i.tag}]` : ""} · {fechaCorta(i.starts_at)}</small></span><b className={"vn-badge " + (i.status === "confirmado" ? "ok" : i.status === "rechazado" ? "rech" : "pend")}>{i.status === "confirmado" ? "CONFIRMADA" : i.status === "rechazado" ? "RECHAZADA" : "PENDIENTE"}</b></li>
              ); })}
            </ul>
          ) : <p className="vx-vacio">Tus inscripciones y su estado (pendiente, confirmada o rechazada) aparecerán aquí.</p>}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Mi equipo (equipo VANTS y plantilla) ───────────── */
export function VistaEquipoNueva({ d, respaldo }: { d: DatosMas; respaldo: ReactNode }) {
  const [eqs, setEqs] = useState<MiEquipoVants[] | null>(null);
  const [ficha, setFicha] = useState<FichaMiembroVants[]>([]);
  const token = d.token;
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    void misEquiposVants(token).then((x) => { if (vivo) setEqs(x ?? []); });
    return () => { vivo = false; };
  }, [token]);
  const eq = eqs?.[0] || null;
  useEffect(() => {
    if (!eq) return;
    let vivo = true;
    void fichaEquipoVants(eq.slug).then((f) => { if (vivo) setFicha(f); });
    return () => { vivo = false; };
  }, [eq?.slug]);
  // Sin sesión o sin equipo VANTS: se queda la vista de equipos de siempre.
  if (!token || (eqs && !eq)) return <>{respaldo}</>;
  if (!eq) return <div className="vx vx-mas"><Titulo t="MI EQUIPO" pill="CARGANDO" /><section className="vx-card"><p className="vx-vacio">Cargando…</p></section></div>;

  const datos = (nick: string) => ficha.find((f) => f.nick.toLowerCase() === nick.toLowerCase());
  const elos = eq.miembros.map((m) => datos(m.nick)?.elo).filter((x): x is number => x != null);
  const libres = Math.max(0, 10 - eq.miembros.length);
  return (
    <div className="vx vx-mas vn">
      <Titulo t="MI EQUIPO" pill={`${eq.nombre.toUpperCase()}${eq.tag ? ` [${eq.tag}]` : ""} · ${eq.capitan ? "CAPITÁN" : "MIEMBRO"}`} />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-roster">
            <div className="vx-cab"><h3>PLANTILLA ({eq.miembros.length}/10)</h3><span className="vx-link-gris">{(eq.juego || "").toUpperCase()}{eq.region ? ` · ${eq.region.toUpperCase()}` : ""}</span></div>
            <div className="vx-mas-roster-cuerpo">
              <div className="vx-mas-jugadores">
                {eq.miembros.map((m) => { const f = datos(m.nick); return (
                  <div key={m.id || m.nick} className={"vx-mas-jugador" + (m.rol === "capitan" ? " lider" : "") + (m.yo ? " yo" : "")}>
                    <Img src={f?.avatar} alt={m.nick} className="vx-mas-jugador-av" />
                    <span><strong>{m.nick}</strong><small>{m.rol === "capitan" ? "CAPITÁN" : "MIEMBRO"}{f?.nivel != null ? ` · NIVEL ${f.nivel}` : ""}{m.unido ? ` · DESDE ${fechaCorta(m.unido).split(",")[0]}` : ""}</small></span>
                    {f?.elo != null && <em>{f.elo} ELO</em>}
                  </div>
                ); })}
              </div>
              <div className="vx-mas-escudo"><Img src={eq.logo_url} alt={eq.nombre} className="vx-mas-escudo-img" /><strong>{eq.nombre.toUpperCase()}</strong></div>
            </div>
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>INVITACIONES Y GESTIÓN</h3></div>
            <div className="vx-mas-kpis">
              <Kpi k="Código de invitación" v={eq.codigo || "—"} />
              <Kpi k="Plazas libres" v={fmt(libres)} />
              <Kpi k="ELO medio" v={elos.length ? fmt(elos.reduce((a, b) => a + b, 0) / elos.length) : "—"} />
            </div>
            <div className="vn-acciones">
              {eq.codigo && <button type="button" className="vn-eq" onClick={() => { void navigator.clipboard?.writeText(eq.codigo || ""); }}><Ico n="mas" className="vn-eq-img" /><small>INVITAR</small><strong>COPIAR CÓDIGO</strong><em className="ok">{eq.codigo}</em></button>}
              <button type="button" className="vn-eq" onClick={() => d.ir("lfg")}><Ico n="buscar-jugadores" className="vn-eq-img" /><small>SCRIMS</small><strong>BUSCAR RIVAL</strong><em>Scrims y LFG</em></button>
              <button type="button" className="vx-jugar vx-mas-jugar vn-cta" onClick={() => openInApp("https://vants.cc/mi-equipo/plantilla")}><strong><Ico n="espadas" className="vi-btn" />GESTIONAR PLANTILLA</strong><small>Roles, retirar jugadores y datos del equipo</small></button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>MIS EQUIPOS</h3><span className="vx-link-gris">{eqs?.length ?? 0}</span></div>
          <ul className="vn-lista">
            {(eqs || []).map((e) => <li key={e.slug} className={e.slug === eq.slug ? "ok" : ""}><span><em>{e.capitan ? "CAPITÁN" : "MIEMBRO"}</em><strong>{e.nombre.toUpperCase()}</strong><small>{e.miembros.length} jugadores{e.tag ? ` · ${e.tag}` : ""}</small></span><b>{iniciales(e.nombre)}</b></li>)}
          </ul>
          <p className="vx-nota">Las altas y bajas se gestionan en vants.cc/mi-equipo.</p>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Cuadro del torneo (diseño «Tournament brackets») ───────────── */
const NOMBRE_RONDA = (r: string, i: number, n: number) => (n - i === 1 ? "FINAL" : n - i === 2 ? "SEMIFINALES" : n - i === 3 ? "CUARTOS" : /^\d+$/.test(r) ? `RONDA ${r}` : r.toUpperCase());
export function CuadroTorneo({ slug }: { slug: string | null }) {
  const [llaves, setLlaves] = useState<LlaveBracket[] | null>(null);
  useEffect(() => {
    if (!slug) return;
    let vivo = true;
    setLlaves(null);
    void fetchBracket(slug).then((b) => { if (vivo) setLlaves(b); });
    return () => { vivo = false; };
  }, [slug]);
  if (!slug) return null;
  const rondas = [...new Set((llaves || []).map((l) => String(l.ronda)))];
  return (
    <div className="vn-cuadro">
      <div className="vx-cab"><h3>CUADRO</h3><span className="vx-link-gris">{llaves == null ? "Cargando…" : llaves.length ? `${llaves.length} cruces` : "Sin generar"}</span></div>
      {llaves && llaves.length ? (
        <div className="vn-cuadro-rondas" style={{ gridTemplateColumns: `repeat(${rondas.length}, minmax(120px, 1fr))` }}>
          {rondas.map((r, i) => (
            <div key={r} className="vn-cuadro-ronda">
              <small>{NOMBRE_RONDA(r, i, rondas.length)}</small>
              {(llaves || []).filter((l) => String(l.ronda) === r).sort((a, b) => a.slot - b.slot).map((l) => (
                <div key={r + l.slot} className={"vn-llave" + (l.estado === "live" ? " vivo" : "")}>
                  {[[l.team_a, l.score_a], [l.team_b, l.score_b]].map(([n, s], k) => (
                    <span key={k} className={l.ganador && l.ganador === n ? "gana" : ""}><strong>{(n as string | null) || "Por definir"}</strong><b>{s ?? "–"}</b></span>
                  ))}
                  {l.estado === "live" && <em>EN VIVO</em>}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : llaves ? <p className="vx-nota">El cuadro aparece cuando la organización cierra las inscripciones y genera los cruces.</p> : null}
    </div>
  );
}
