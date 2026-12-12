import { useEffect, useRef, useState } from "react";
import {
  cambiarCreditosPorPase, canjearCodigo, enviarTicketSoporte, leerRecompensas, misPagos, misTicketsSoporte, openInApp, resumenCreditos,
  type PagoVants, type RecompensasVants, type ResumenCreditosVants, type TicketSoporteVants,
} from "../lib/vantsApi";
import { Ico } from "./Ico";
import { ERRORES_CANJE, ERRORES_PASE, ESTADO_PAGO, Titulo, Vacio, fmt, textoMotivo, useCatalogo, type DatosMas, type PlanPortada } from "./PortadaMas";
import "../portadaNuevas.css";

/**
 * Tienda › Recargar, Transacciones y Soporte con los diseños «Top-up & Store»,
 * «Transaction History» y «Player Support», al nivel de vants.cc.
 * Solo datos reales de la cuenta; sin sesión se pide entrar.
 */

const fechaDb = (s: string | null | undefined) => { if (!s) return null; const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z"); return isNaN(d.getTime()) ? null : d; };
const dinero = (cents: number, moneda: string) => { try { return (cents / 100).toLocaleString("es-ES", { style: "currency", currency: (moneda || "EUR").toUpperCase() }); } catch { return (cents / 100).toFixed(2) + " " + moneda; } };
const fechaTabla = (d: Date | null) => (d ? d.toLocaleString("es-ES", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).toUpperCase() : "—");
const MOTIVO_EXTRA: Record<string, string> = { clip: "Clip publicado", inscripcion: "Inscripción en torneo" };
const motivo = (m: string) => MOTIVO_EXTRA[m] || textoMotivo(m);
const PERIODO: Record<string, string> = { mo: "mensual", yr: "anual", one_time: "pago único" };
const METODO: Record<string, string> = { stripe: "Stripe", paypal: "PayPal", creditos: "Créditos VANTS" };
const claseEstado = (t: string) => (t === "Pagado" ? "ok" : t === "Pendiente" ? "pend" : "rech");
function K({ t, v, s }: { t: string; v: string; s: string }) {
  return <div className="vx-kpi caja vn-k"><small>{t}</small><strong>{v}</strong>{s && <em>{s}</em>}</div>;
}

function SinSesion({ d, t, p }: { d: DatosMas; t: string; p: string }) {
  return (
    <section className="vx-card">
      <Vacio t={t} p={p}><button type="button" className="vx-btn-rojo" onClick={d.entrar}>ENTRAR</button></Vacio>
    </section>
  );
}

/* ───────────── Transacciones (Historial de compras) ───────────── */
type Fila = { k: string; tipo: "pago" | "credito"; fecha: Date | null; ref: string; concepto: string; metodo: string; importe: string; signo: string; estado: string };

export function VistaTransaccionesNueva({ d }: { d: DatosMas }) {
  const cat = useCatalogo();
  const [pagos, setPagos] = useState<PagoVants[] | null>(null);
  const [cred, setCred] = useState<ResumenCreditosVants | null>(null);
  const [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState<"todo" | "pago" | "credito">("todo");
  useEffect(() => {
    if (!d.token) { setPagos(null); setCred(null); return; }
    let vivo = true;
    setCargando(true);
    void Promise.all([misPagos(d.token), resumenCreditos(d.token)]).then(([p, c]) => { if (!vivo) return; setPagos(p); setCred(c); setCargando(false); });
    return () => { vivo = false; };
  }, [d.token]);
  const arte = cat?.agentes.find((a) => a.nombre === "Cypher")?.retrato || null;

  if (!d.token) return <div className="vx vx-mas"><Titulo t="HISTORIAL DE COMPRAS" pill="COMPRAS Y SALDOS" /><SinSesion d={d} t="Entra para ver tus compras" p="Tus pagos de planes, el pase de temporada y todos los movimientos de créditos aparecen aquí." /></div>;

  const ps = pagos || [];
  const pagados = ps.filter((p) => ESTADO_PAGO[p.estado || ""] === "Pagado");
  const porMoneda = new Map<string, number>();
  for (const p of pagados) porMoneda.set(p.moneda, (porMoneda.get(p.moneda) || 0) + p.importe_cents);
  const monedas = Array.from(porMoneda.entries()).sort((a, b) => b[1] - a[1]);
  const ultima = ps[0] ? fechaDb(ps[0].fecha) : null;
  const filas: Fila[] = [
    ...ps.map((p, i) => ({
      k: "p" + i, tipo: "pago" as const, fecha: fechaDb(p.fecha), ref: p.referencia,
      concepto: (p.concepto || "Compra") + (p.periodo && PERIODO[p.periodo] ? " · " + PERIODO[p.periodo] : ""),
      metodo: METODO[String(p.metodo || "").toLowerCase()] || p.metodo || "—", importe: dinero(p.importe_cents, p.moneda), signo: "",
      estado: ESTADO_PAGO[p.estado || ""] || (p.estado ? "Pendiente" : "—"),
    })),
    ...(cred?.movimientos || []).map((m, i) => ({
      k: "c" + i, tipo: "credito" as const, fecha: fechaDb(m.creado), ref: m.ref ? String(m.ref).slice(0, 18) : "—",
      concepto: motivo(m.motivo), metodo: "Créditos VANTS", importe: (m.delta > 0 ? "+" : "") + fmt(m.delta) + " CR",
      signo: m.delta >= 0 ? "mas" : "menos", estado: "Pagado",
    })),
  ].sort((a, b) => (b.fecha?.getTime() || 0) - (a.fecha?.getTime() || 0));
  const vista = filas.filter((f) => filtro === "todo" || f.tipo === filtro);

  return (
    <div className="vx vx-mas">
      <Titulo t="HISTORIAL DE COMPRAS" pill={`COMPRAS Y SALDOS${pagos ? ` · ${ps.length} ${ps.length === 1 ? "COMPRA" : "COMPRAS"}` : ""}`} />
      <div className="vn-fila2">
        <section className="vx-card">
          <div className="vx-cab"><h3>RESUMEN DE COMPRAS</h3><span className="vn-tend"><Ico n="tendencia" className="vn-tend-img" />{cargando ? "Cargando…" : <>TOTAL COMPRAS <b>{ps.length}</b></>}</span></div>
          <div className="vn-k4">
            <K t="TOTAL GASTADO" v={pagos ? (monedas.length ? dinero(monedas[0][1], monedas[0][0]) : dinero(0, "EUR")) : "—"} s={monedas.length > 1 ? `+ ${monedas.length - 1} moneda más` : `${pagados.length} ${pagados.length === 1 ? "pago" : "pagos"}`} />
            <K t="SALDO DE CRÉDITOS" v={cred ? (cred.ilimitado ? "∞" : fmt(cred.saldo)) : "—"} s={cred ? (cred.ilimitado ? "Ilimitados" : `de ${fmt(cred.tope)}`) : ""} />
            <K t="PLAN ACTUAL" v={cred ? cred.plan.nombre : "—"} s={cred ? (cred.plan.owner ? "Organización" : cred.plan.activo ? (cred.plan.dias_restantes != null ? `Quedan ${cred.plan.dias_restantes} días` : "Activo") : "Gratuito") : ""} />
            <K t="ÚLTIMA COMPRA" v={ultima ? ultima.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).toUpperCase() : pagos ? "NINGUNA" : "—"} s={ps[0]?.concepto || ""} />
          </div>
        </section>
        <section className="vx-card vx-mas-heroe vn-heroe">
          {arte && <img src={arte} alt="" className="vx-mas-heroe-arte" />}
          <Ico n="monedas-5" className="vn-arte-cofre" />
          <div className="vx-mas-heroe-txt vn-compras-txt">
            <strong>TU HISTORIAL, SIN SORPRESAS</strong>
            <small>Pagos con Stripe y créditos ganados o gastados en VANTS. Nunca guardamos datos de tu tarjeta.</small>
            <button type="button" className="vx-btn-rojo" onClick={() => d.irVista("recargar")}>RECARGAR</button>
          </div>
        </section>
      </div>
      <section className="vx-card">
        <div className="vx-cab">
          <h3>MOVIMIENTOS</h3>
          <div className="vn-filtros">
            {([["todo", "TODO"], ["pago", "PAGOS"], ["credito", "CRÉDITOS"]] as const).map(([v, t]) => (
              <button key={v} type="button" className={filtro === v ? "on" : undefined} onClick={() => setFiltro(v)}>{t}</button>
            ))}
          </div>
        </div>
        <table className="vx-mas-tabla vn-tabla-compras">
          <thead><tr><th>Fecha</th><th>Referencia</th><th>Concepto</th><th>Método</th><th>Importe</th><th>Estado</th></tr></thead>
          <tbody>
            {vista.length ? vista.map((f) => (
              <tr key={f.k}>
                <td>{fechaTabla(f.fecha)}</td>
                <td className="vn-ref">{f.ref}</td>
                <td><span className={"vn-concepto " + f.tipo}><Ico n={f.tipo === "credito" ? "credito" : "vp"} className="vn-concepto-img" />{f.concepto}</span></td>
                <td><span className="vn-metodo"><Ico n={f.tipo === "credito" ? "radianita" : f.metodo === "PayPal" ? "paypal" : "tarjeta"} className="vn-metodo-img" />{f.metodo}</span></td>
                <td className={"vn-imp " + f.signo}>{f.importe}</td>
                <td><span className={"vn-badge " + claseEstado(f.estado)}>{f.estado === "Pagado" ? "COMPLETADO" : f.estado.toUpperCase()}</span></td>
              </tr>
            )) : (
              <tr><td colSpan={6} className="vx-mas-tabla-vacia">{cargando ? "Cargando tus movimientos…" : filtro === "credito" ? "Sin movimientos de créditos. Cobra el bono diario o publica clips para ganar." : "Todavía no hay compras. Cuando compres un plan o el pase aparecerá aquí."}</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/* ───────────── Recargar (Top-up & Store) ───────────── */
type Paquete = { id: string; plan: PlanPortada; period: "mo" | "yr" | "one_time"; sub: string; precio: string; extra: string | null; tag: string | null };
const ARTE_PAQ = ["sobre", "monedas-2", "monedas-3", "monedas-4", "monedas-5"];
const euros = (s: string) => { const m = s.match(/(\d+[.,]\d{2})\s*€/); return m ? Number(m[1].replace(",", ".")) : null; };

export function VistaRecargarNueva({ d }: { d: DatosMas }) {
  const cat = useCatalogo();
  const paquetes: Paquete[] = d.planes.flatMap((p) => (p.checkout || []).map((c) => ({ id: p.id + "-" + c.period, plan: p, period: c.period, sub: PERIODO[c.period]?.toUpperCase() || c.period, precio: c.label.split("·").pop()?.trim() || p.precio, extra: null as string | null, tag: null as string | null })));
  // Ahorro real del anual frente a 12 mensualidades, calculado con los precios del plan.
  for (const q of paquetes) {
    if (q.period !== "yr") continue;
    const mo = paquetes.find((x) => x.plan.id === q.plan.id && x.period === "mo");
    const a = euros(q.precio), m = mo ? euros(mo.precio) : null;
    if (a && m) { const ah = Math.round((1 - a / (m * 12)) * 100); if (ah > 0) { q.extra = `Ahorras un ${ah}% frente al mensual`; q.tag = "MEJOR PRECIO"; } }
  }
  const [sel, setSel] = useState<string>(paquetes.find((p) => p.tag)?.id || paquetes[0]?.id || "");
  const paq = paquetes.find((p) => p.id === sel) || paquetes[0] || null;
  const [cred, setCred] = useState<ResumenCreditosVants | null>(null);
  const [rec, setRec] = useState<RecompensasVants | null>(null);
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState<{ ok: boolean; t: string } | null>(null);
  const [ocupado, setOcupado] = useState<"" | "codigo" | "pase">("");
  const cargar = (token: string) => void Promise.all([resumenCreditos(token), leerRecompensas(token)]).then(([c, r]) => { setCred(c); setRec(r); });
  useEffect(() => { if (d.token) cargar(d.token); else { setCred(null); setRec(null); } }, [d.token]);
  const arte = cat?.agentes.find((a) => a.nombre === "Sage")?.retrato || null;

  const bloqueoPase = !cred ? null : cred.plan.owner ? "ACCESO TOTAL" : cred.plan.activo && cred.plan.id !== "pase" ? "TU PLAN YA LO INCLUYE" : null;
  const puedePase = !!(cred && rec && !bloqueoPase && (cred.ilimitado || cred.saldo >= rec.pase.coste));
  async function canjear() {
    if (!d.token) { d.entrar(); return; }
    const c = codigo.trim().toUpperCase();
    if (c.length < 4) { setAviso({ ok: false, t: "Escribe el código completo." }); return; }
    setOcupado("codigo"); setAviso(null);
    const r = await canjearCodigo(d.token, c);
    setOcupado("");
    if (r.ok) { setCodigo(""); setAviso({ ok: true, t: `Código canjeado: ${r.recompensa || "recompensa aplicada"}.` }); cargar(d.token); }
    else setAviso({ ok: false, t: ERRORES_CANJE[r.error || ""] || "No se pudo canjear (" + (r.error || "error") + ")." });
  }
  async function pase() {
    if (!d.token || !rec) return;
    if (!window.confirm(`¿Cambiar ${rec.pase.coste} créditos por ${rec.pase.dias} días de PASE S4?`)) return;
    setOcupado("pase"); setAviso(null);
    const r = await cambiarCreditosPorPase(d.token);
    setOcupado("");
    if (r.ok) { setAviso({ ok: true, t: `PASE S4 activado durante ${r.dias ?? rec.pase.dias} días.` }); cargar(d.token); }
    else setAviso({ ok: false, t: ERRORES_PASE[r.error || ""] || "No se pudo hacer el cambio (" + (r.error || "error") + ")." });
  }

  return (
    <div className="vx vx-mas">
      <Titulo t="RECARGA Y TIENDA" pill="PLANES OFICIALES · PAGO SEGURO CON STRIPE" />
      {cred && <div className="vn-saldo"><span><Ico n="credito" className="vn-saldo-img" /><b>{cred.ilimitado ? "∞" : fmt(cred.saldo)}</b> CRÉDITOS</span><span>PLAN <b>{cred.plan.nombre}</b></span></div>}
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe vn-heroe vn-paq-caja">
            {arte && <img src={arte} alt="" className="vx-mas-heroe-arte" />}
            <div className="vx-cab"><h3>PAQUETES</h3><span className="vx-link-gris">Elige uno</span></div>
            {paquetes.length ? (
              <div className="vn-paquetes">
                {paquetes.map((p, i) => (
                  <button key={p.id} type="button" className={"vn-paq" + (paq?.id === p.id ? " on" : "")} style={{ ["--c" as string]: p.plan.color }} onClick={() => setSel(p.id)}>
                    {p.tag && <span className="vn-paq-tag">{p.tag}</span>}
                    <small>{p.sub}</small>
                    <strong>{p.plan.nombre}</strong>
                    <b>{p.precio}</b>
                    {p.extra && <em>{p.extra}</em>}
                    <Ico n={ARTE_PAQ[i % ARTE_PAQ.length]} className="vn-paq-arte" />
                    <span className="vn-paq-desc">{p.plan.beneficios.slice(0, 2).join(" · ")}</span>
                    <span className="vn-paq-sel">{paq?.id === p.id ? "ELEGIDO" : "ELEGIR"}</span>
                  </button>
                ))}
              </div>
            ) : <Vacio t="Sin paquetes" p="No hay planes a la venta ahora mismo." />}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>PASE CON CRÉDITOS</h3><span className="vx-link-gris">Sin pagar dinero</span></div>
            {!d.token ? <p className="vx-nota">Entra para cambiar tus créditos por días de PASE S4.</p> : rec ? (
              <div className="vn-pase">
                <p className="vx-nota">Cambia <b>{fmt(rec.pase.coste)} créditos</b> por <b>{rec.pase.dias} días de PASE S4</b>.{cred && !cred.ilimitado ? ` Tienes ${fmt(cred.saldo)}.` : ""}</p>
                <button type="button" className="vn-chat" disabled={!puedePase || ocupado !== ""} onClick={pase}>{ocupado === "pase" ? "CAMBIANDO…" : bloqueoPase || (puedePase ? "CANJEAR CRÉDITOS" : "CRÉDITOS INSUFICIENTES")}</button>
              </div>
            ) : <p className="vx-nota">Cargando…</p>}
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>PAGO</h3></div>
          {paq ? (
            <>
              <div className="vx-mas-resumen"><small>PAQUETE</small><strong>{paq.plan.nombre}</strong><span>{paq.sub.toLowerCase()}{paq.extra ? " · " + paq.extra : ""}</span></div>
              <div className="vn-total"><span>TOTAL</span><b>{paq.precio}</b></div>
              <span className="vx-nota">{paq.period === "one_time" ? "Pago único, sin renovación." : "Se renueva solo; cancélalo cuando quieras desde Stripe."} Impuestos incluidos.</span>
              <div className="vx-mas-resumen"><small>MÉTODO DE PAGO</small><div className="vn-metodos"><span className="on"><Ico n="visa" /></span><span className="on"><Ico n="mastercard" /></span></div><span>Tarjeta de débito o crédito en la página segura de Stripe.</span></div>
              <button type="button" className="vx-btn-rojo grande" disabled={d.pagando !== null} onClick={() => d.pagar(paq.plan, paq.period)}>{d.pagando ? "ABRIENDO PAGO…" : <span className="vn-btn-txt"><Ico n="rayo" className="vi-btn" />IR AL PAGO</span>}<small>Pago cifrado · VANTS no guarda tu tarjeta</small></button>
            </>
          ) : null}
          <div className="vx-cab" style={{ marginTop: 14 }}><h3>CANJEAR CÓDIGO</h3></div>
          <div className="vn-codigo">
            <input className="vx-mas-input" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") void canjear(); }} placeholder="ESCRIBE EL CÓDIGO" maxLength={40} aria-label="Código promocional" />
            <button type="button" className="vn-chat" disabled={ocupado !== "" || !codigo.trim()} onClick={() => void canjear()}>{ocupado === "codigo" ? "…" : "CANJEAR"}</button>
          </div>
          {aviso && <p className={"vx-nota " + (aviso.ok ? "vn-ok" : "vn-mal")}>{aviso.t}</p>}
          <button type="button" className="vx-link" onClick={() => d.irVista("transacciones")}>Ver mi historial de compras →</button>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── Soporte (Player Support) ───────────── */
const CATEGORIAS: [string, string, string][] = [
  ["Cuenta y acceso", "escudo-llave", "Inicio de sesión, perfil y recuperación"],
  ["Cuentas vinculadas", "mando", "Riot, FACEIT, Discord, Twitch y Kick"],
  ["Torneos y equipos", "clasificacion", "Inscripciones, resultados y plantillas"],
  ["Planes y pagos", "billetes", "Cobros, planes, créditos y reembolsos"],
  ["Reportar jugador", "aviso", "Trampas, conducta o suplantación"],
  ["Otro", "video-chat", "Fallos del launcher, ideas o cualquier otra cosa"],
];
const FAQ_S: [string, string][] = [
  ["El launcher no abre un juego", "Comprueba en Biblioteca que el juego está detectado y pulsa Actualizar juegos."],
  ["No veo mis partidas de VALORANT", "Conecta tu Riot ID en Ajustes y juega una partida con VantsTracker activo."],
  ["¿Cómo activo VANTS PRO?", "En Recargar elige el paquete y paga con Stripe; se activa al confirmar el pago."],
  ["¿Dónde veo mis pagos?", "En Tienda › Transacciones tienes todos tus pagos y movimientos de créditos."],
  ["¿Cómo gano créditos?", "Cobra el bono diario en Inventario, publica clips y participa en torneos."],
];
const ERR_TICKET: Record<string, string> = {
  categoria_invalida: "Elige una categoría.",
  asunto_corto: "Escribe un asunto (mínimo 4 caracteres).",
  mensaje_corto: "Describe tu consulta (mínimo 10 caracteres).",
  demasiadas_consultas: "Has enviado 5 tickets en 24 horas. Espera o escríbenos en Discord.",
  sin_sesion: "Tu sesión caducó. Vuelve a entrar.",
  red_no_disponible: "Sin conexión. Revisa tu internet.",
};

export function VistaSoporteNueva({ d }: { d: DatosMas }) {
  const [tickets, setTickets] = useState<TicketSoporteVants[] | null>(null);
  const [categoria, setCategoria] = useState(CATEGORIAS[0][0]);
  const [asunto, setAsunto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [abierta, setAbierta] = useState<number | null>(null);
  const [st, setSt] = useState<{ k: "idle" | "enviando" | "ok" | "mal"; t?: string }>({ k: "idle" });
  const formRef = useRef<HTMLElement>(null);
  const cargar = (token: string) => void misTicketsSoporte(token).then(setTickets);
  useEffect(() => { if (d.token) cargar(d.token); else setTickets(null); }, [d.token]);

  async function enviar() {
    if (!d.token) { d.entrar(); return; }
    const a = asunto.trim(), m = mensaje.trim();
    if (a.length < 4 || m.length < 10) { setSt({ k: "mal", t: "Escribe un asunto (mín. 4 caracteres) y describe tu consulta (mín. 10)." }); return; }
    setSt({ k: "enviando" });
    const r = await enviarTicketSoporte(d.token, { categoria, asunto: a, mensaje: m });
    if (r.ok) { setAsunto(""); setMensaje(""); setSt({ k: "ok", t: `Ticket ${r.id || ""} enviado. El equipo de soporte ya lo tiene.` }); cargar(d.token); }
    else setSt({ k: "mal", t: ERR_TICKET[r.error || ""] || "No se pudo enviar (" + (r.error || "error") + ")." });
  }

  return (
    <div className="vx vx-mas">
      <Titulo t="SOPORTE AL JUGADOR" pill="AYUDA Y TICKETS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card">
            <div className="vx-cab"><h3>CATEGORÍAS DE AYUDA</h3></div>
            <div className="vx-mas-cats">
              {CATEGORIAS.map(([c, i, s]) => (
                <button key={c} type="button" className={categoria === c ? "vn-cat-on" : undefined} onClick={() => { setCategoria(c); formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
                  <Ico n={i} className="vn-cat-img" /><span><strong>{c.toUpperCase()}</strong><small>{s}</small></span>
                </button>
              ))}
            </div>
          </section>
          <section className="vx-card" ref={formRef}>
            <div className="vx-cab"><h3>ENVIAR UN TICKET</h3><span className="vx-link-gris">Máximo 5 al día</span></div>
            <div className="vn-form">
              <div className="vn-form-2">
                <select className="vx-mas-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoría">{CATEGORIAS.map(([c]) => <option key={c} value={c}>{c}</option>)}</select>
                <input className="vx-mas-input" value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={120} placeholder="ASUNTO" aria-label="Asunto" />
              </div>
              <textarea className="vx-mas-input" value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={1200} rows={4} placeholder="Describe el problema: tu nick, la partida o el torneo y cualquier detalle útil…" aria-label="Descripción" />
              <button type="button" className="vx-btn-rojo grande" disabled={st.k === "enviando"} onClick={() => void enviar()}>{st.k === "enviando" ? "ENVIANDO…" : d.token ? "ENVIAR TICKET" : "ENTRAR PARA ENVIAR"}<small>Llega al momento al equipo de soporte</small></button>
              {st.t && <p className={"vx-nota " + (st.k === "ok" ? "vn-ok" : "vn-mal")}>{st.t}</p>}
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>RECURSOS ÚTILES</h3></div>
          <ul className="vx-mas-faq">
            {FAQ_S.map(([q, a], i) => (
              <li key={q}><button type="button" onClick={() => setAbierta(abierta === i ? null : i)}><strong>{q}</strong><b>{abierta === i ? "−" : "›"}</b></button>{abierta === i && <p>{a}</p>}</li>
            ))}
          </ul>
          <div className="vx-mas-chat">
            <div><Ico n="chat-vivo" className="vn-chat-img" /><strong>AYUDA INMEDIATA</strong><em>● 24/7</em></div>
            <small>La IA de VANTS responde al momento sobre el launcher, tus juegos y VANTS.</small>
            <button type="button" onClick={d.abrirIA}>ABRIR AYUDA IA</button>
            <button type="button" onClick={() => openInApp("https://discord.gg/7HdrQffZUj")}>DISCORD DE VANTS</button>
          </div>
          <div className="vx-cab" style={{ marginTop: 12 }}><h3>MIS TICKETS</h3>{tickets && tickets.length > 0 && <span className="vx-link-gris">{tickets.length}</span>}</div>
          {!d.token ? <p className="vx-nota">Entra para ver el estado de tus tickets.</p> : tickets === null ? <p className="vx-nota">Cargando…</p> : tickets.length ? (
            <ul className="vn-lista">
              {tickets.slice(0, 6).map((x) => (
                <li key={x.id} className={x.estado === "resuelta" ? "ok" : "prox"}>
                  <span><em>{(x.estado_txt || x.estado).toUpperCase()}</em><strong>{x.asunto}</strong><small>{x.id} · {x.categoria}</small></span>
                  <b>{fechaDb(x.creado)?.toLocaleDateString("es-ES", { day: "numeric", month: "short" }) || ""}</b>
                </li>
              ))}
            </ul>
          ) : <p className="vx-nota">No has enviado tickets todavía.</p>}
        </aside>
      </div>
    </div>
  );
}
