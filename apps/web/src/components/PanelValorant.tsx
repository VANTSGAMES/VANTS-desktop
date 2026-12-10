import { useEffect, useMemo, useState } from "react";
import type { PartidaValo, ProgresoValorant } from "../lib/vantsApi";

/**
 * Panel de VALORANT del perfil (diseño tipo tracker): agente principal, otros agentes,
 * resumen competitivo, rango actual, pico y últimas partidas. Todo sale de /int/progreso
 * (VantsTracker); las imágenes de los agentes, de valorant-api.com.
 */

interface ArteAgente { retrato: string | null; icono: string | null }
let cacheAgentes: Promise<Record<string, ArteAgente>> | null = null;
function cargarAgentes(): Promise<Record<string, ArteAgente>> {
  if (!cacheAgentes) {
    cacheAgentes = fetch("https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=es-ES")
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j: { data?: { displayName: string; fullPortrait?: string | null; displayIconSmall?: string | null }[] }) => {
        const m: Record<string, ArteAgente> = {};
        for (const a of j.data || []) m[clave(a.displayName)] = { retrato: a.fullPortrait || null, icono: a.displayIconSmall || null };
        return m;
      })
      .catch(() => ({}));
  }
  return cacheAgentes;
}
const clave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

interface ResumenAgente { nombre: string; partidas: number; victorias: number; kills: number; muertes: number; acs: number[] }

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;

function Anillo({ valor }: { valor: number | null }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className="vd-anillo">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="vd-anillo-fondo" />
        <circle cx="42" cy="42" r={r} className="vd-anillo-valor" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div><small>Victorias</small><strong>{num(valor, 1, "%")}</strong></div>
    </div>
  );
}

function AvatarAgente({ nombre, arte, grande }: { nombre: string; arte?: ArteAgente; grande?: boolean }) {
  const src = grande ? arte?.retrato || arte?.icono : arte?.icono;
  if (src) return <img className={grande ? "vd-retrato" : "vd-ico-agente"} src={src} alt="" loading="lazy" />;
  return <span className={grande ? "vd-retrato vd-sin-arte" : "vd-ico-agente vd-sin-arte"} aria-hidden="true">{nombre.slice(0, 2).toUpperCase()}</span>;
}

export function PanelValorant({ v, cargando, propio }: { v: ProgresoValorant | null; cargando: boolean; propio: boolean }) {
  const [arte, setArte] = useState<Record<string, ArteAgente>>({});
  useEffect(() => { void cargarAgentes().then(setArte); }, []);

  const partidas: PartidaValo[] = v?.partidas || [];
  const agentes = useMemo(() => {
    const m = new Map<string, ResumenAgente>();
    for (const p of partidas) {
      if (!p.agente) continue;
      const a = m.get(p.agente) || { nombre: p.agente, partidas: 0, victorias: 0, kills: 0, muertes: 0, acs: [] };
      a.partidas++; if (p.victoria) a.victorias++;
      a.kills += p.kills; a.muertes += p.muertes;
      if (p.acs != null) a.acs.push(p.acs);
      m.set(p.agente, a);
    }
    return [...m.values()].sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias);
  }, [partidas]);

  const s = v?.stats || {};
  const tot = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, a: t.a + p.asistencias, w: t.w + (p.victoria ? 1 : 0) }), { k: 0, d: 0, a: 0, w: 0 });
  const acsMedio = (() => { const l = partidas.map((p) => p.acs).filter((x): x is number => x != null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; })();
  const competitivas = v?.competitivas ?? null;
  const victorias = v?.victorias ?? null;
  const winRate = competitivas && victorias != null ? pct(victorias, competitivas) : pct(tot.w, partidas.length);
  const ganadas = victorias ?? tot.w;
  const perdidas = competitivas != null && victorias != null ? competitivas - victorias : partidas.length - tot.w;
  const kd = s.kd ?? (tot.d ? tot.k / tot.d : null);

  const top = agentes[0];
  const otros = agentes.slice(1, 3);

  return (
    <div className="vd">
      <div className="vd-modos" role="tablist" aria-label="Modo">
        <span className="vd-modo activo" role="tab" aria-selected="true">COMPETITIVO</span>
        <span className="vd-modo-info">{v?.riot || ""}{v?.region ? ` · ${v.region.toUpperCase()}` : ""}</span>
      </div>

      <div className="vd-grid">
        {/* Agente principal */}
        <section className="vd-card vd-top">
          <div className="vd-top-txt">
            <small className="vd-eti">Agente principal</small>
            {top ? (
              <>
                <h3 className="vd-top-nombre">{top.nombre.toUpperCase()} <span>{top.partidas} partidas recientes</span></h3>
                <div className="vd-top-cifras">
                  <div><small>% victorias</small><strong>{num(pct(top.victorias, top.partidas), 1, "%")}</strong></div>
                  <div><small>K/D</small><strong>{num(top.muertes ? top.kills / top.muertes : null, 2)}</strong></div>
                  <div><small>ACS medio</small><strong>{num(top.acs.length ? top.acs.reduce((a, b) => a + b, 0) / top.acs.length : null, 0)}</strong></div>
                </div>
              </>
            ) : (
              <p className="vd-vacio">{cargando ? "Cargando tus partidas…" : "Juega competitivas para ver tu agente principal."}</p>
            )}
          </div>
          {top && <AvatarAgente nombre={top.nombre} arte={arte[clave(top.nombre)]} grande />}
        </section>

        {/* Otros agentes */}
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
                    <AvatarAgente nombre={a.nombre} arte={arte[clave(a.nombre)]} grande />
                  </>
                ) : (
                  <p className="vd-vacio">—</p>
                )}
              </section>
            );
          })}
        </div>

        {/* Últimas partidas */}
        <section className="vd-card vd-ultimas">
          <div className="vd-card-cab"><h3>Últimas partidas</h3></div>
          {partidas.length === 0 ? (
            <p className="vd-vacio">{propio ? (cargando ? "Cargando…" : "Sin partidas recientes. Usa /stats general en el Discord de VANTS para refrescarlas.") : "Las partidas solo se ven en el perfil propio."}</p>
          ) : (
            <ul>
              {partidas.slice(0, 10).map((p, i) => (
                <li key={i} className={p.victoria ? "gana" : "pierde"}>
                  {p.agente ? <AvatarAgente nombre={p.agente} arte={arte[clave(p.agente)]} /> : <span className="vd-ico-agente vd-sin-arte" />}
                  <div className="vd-ult-mapa"><strong>{(p.mapa || "—").toUpperCase()}</strong><span>{p.marcador || (p.victoria ? "Victoria" : "Derrota")}</span></div>
                  <div className="vd-ult-kda"><small>K / D / A</small><strong>{p.kills} / {p.muertes} / {p.asistencias}</strong></div>
                  {p.acs != null && <div className="vd-ult-acs"><small>ACS</small><strong>{p.acs}</strong></div>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Resumen competitivo */}
        <section className="vd-card vd-resumen">
          <div className="vd-card-cab"><h3>Resumen competitivo</h3><span className="vd-pill">{v?.region ? v.region.toUpperCase() : "TEMPORADA"}</span></div>
          <div className="vd-resumen-top">
            <Anillo valor={winRate} />
            <div className="vd-wl gana"><strong>{num(ganadas)}</strong> VICTORIAS</div>
            <div className="vd-wl pierde"><strong>{num(perdidas)}</strong> DERROTAS</div>
          </div>
          <div className="vd-kpis">
            {[
              ["Kills", num(tot.k)],
              ["% headshot", num(s.hs, 0, "%")],
              ["Muertes", num(tot.d)],
              ["K/D", num(kd, 2)],
              ["Asistencias", num(tot.a)],
              ["ACS medio", num(acsMedio, 0)],
            ].map(([k, val]) => (
              <div key={k}><small>{k}</small><strong>{val}</strong></div>
            ))}
          </div>
        </section>

        {/* Rango y pico */}
        <section className="vd-card vd-rango">
          <small className="vd-eti">Rango</small>
          {v?.icono ? <img src={v.icono} alt="" /> : <span className="vd-rango-sin" aria-hidden="true" />}
          <strong>{(v?.tier || "Sin rango").toUpperCase()}</strong>
          {v?.rr != null && <span>{v.rr} RR</span>}
        </section>
        <section className="vd-card vd-pico">
          <small className="vd-eti">Rango máximo</small>
          <strong>{(v?.pico || "—").toUpperCase()}</strong>
          <span>Logros {v?.logros ? `${v.logros.conseguidos}/${v.logros.total}` : "—"}</span>
        </section>
      </div>
    </div>
  );
}
