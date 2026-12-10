import { useEffect, useState } from "react";
import {
  fetchProgresoValorant,
  fetchYoFaceit,
  openInApp,
  type ProgresoValorant,
  type YoFaceit,
} from "../lib/vantsApi";

/**
 * «Mis estadísticas» en VANTS PC: los datos reales que VANTS Track muestra en vants.cc
 * (client/src/pages/Track.tsx → TarjetaCs2RealWrapper y TarjetaValorantRealWrapper):
 * CS2 desde FACEIT (/int/yo) y VALORANT desde VantsTracker (/int/progreso).
 * Si la cuenta no está vinculada, invita a vincularla en vants.cc.
 */

type Kpi = [string, string];
type Fila = { victoria: boolean; titulo: string; detalle: string; url?: string | null };

const media = (vals: (number | null | undefined)[], dec = 2): string => {
  const ok = vals.filter((x): x is number => typeof x === "number" && !Number.isNaN(x));
  return ok.length ? (ok.reduce((a, b) => a + b, 0) / ok.length).toFixed(dec) : "—";
};

function Tarjeta({
  juego,
  fuente,
  avatar,
  nombre,
  subtitulo,
  kpis,
  filas,
  vacio,
}: {
  juego: string;
  fuente: string;
  avatar: string | null;
  nombre: string;
  subtitulo: string;
  kpis: Kpi[];
  filas: Fila[];
  vacio: string;
}) {
  return (
    <div className="pv-card me-card" data-testid={"mis-stats-" + juego.toLowerCase()}>
      <div className="me-cab">
        <img src={avatar || "./brand/vants-mark.png"} alt="" className="me-avatar" />
        <div className="me-cab-txt">
          <div className="me-nombre">{nombre}</div>
          <div className="me-sub">{subtitulo}</div>
        </div>
        <span className="me-tag">{fuente}</span>
      </div>
      <div className="me-kpis">
        {kpis.map(([l, v]) => (
          <div key={l} className="me-kpi"><b>{v}</b><span>{l}</span></div>
        ))}
      </div>
      {filas.length > 0 ? (
        <div className="me-partidas">
          {filas.map((f, i) => (
            <button
              key={i}
              type="button"
              className={"me-partida " + (f.victoria ? "v" : "d")}
              onClick={() => f.url && openInApp(f.url)}
              disabled={!f.url}
            >
              <span className="me-res">{f.victoria ? "V" : "D"}</span>
              <span className="me-p-t">{f.titulo}</span>
              <span className="me-p-d">{f.detalle}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="pv-vacio">{vacio}</div>
      )}
    </div>
  );
}

function SinVincular({ juego, texto }: { juego: string; texto: string }) {
  return (
    <div className="pv-card me-card me-sin" data-testid={"mis-stats-" + juego.toLowerCase() + "-sin"}>
      <div className="me-nombre">{juego}</div>
      <p className="me-sub">{texto}</p>
      <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil/cuentas")}>
        Vincular cuenta
      </button>
    </div>
  );
}

function TarjetaCs2({ yo }: { yo: YoFaceit | null }) {
  const f = yo?.faceit_vinculado ? yo.faceit : null;
  if (!f) return <SinVincular juego="CS2" texto="Vincula tu cuenta de FACEIT para ver tu K/D, ADR, HS y tus últimas partidas de Counter-Strike 2." />;
  const { jugador, estadisticas: e, partidas } = f;
  const rec = partidas.slice(0, 6);
  const kpis: Kpi[] = [
    ["K/D", e?.kd != null ? String(e.kd) : media(rec.map((p) => p.kd))],
    ["ADR", e?.adr != null ? String(e.adr) : media(rec.map((p) => p.adr), 1)],
    ["HS", e?.hs != null ? `${Math.round(e.hs)}%` : "—"],
    ["Winrate", e?.winrate != null ? `${Math.round(e.winrate)}%` : "—"],
    ["Partidas", e?.partidas != null ? String(e.partidas) : String(rec.length)],
  ];
  return (
    <Tarjeta
      juego="CS2"
      fuente="Datos reales · FACEIT"
      avatar={jugador.avatar}
      nombre={jugador.nickname}
      subtitulo={["CS2 · FACEIT", jugador.region, jugador.nivel ? `Nv ${jugador.nivel}` : null, jugador.elo != null ? `${jugador.elo} ELO` : null].filter(Boolean).join(" · ")}
      kpis={kpis}
      filas={rec.map((p) => ({
        victoria: p.victoria,
        titulo: [p.marcador || "—", (p.mapa || "").replace(/^de_/, "")].filter(Boolean).join(" · "),
        detalle: [p.kills != null ? `${p.kills} kills` : null, p.kd != null ? `K/D ${p.kd}` : null, p.adr != null ? `ADR ${p.adr}` : null, p.hs != null ? `HS ${p.hs}%` : null].filter(Boolean).join(" · "),
        url: p.url,
      }))}
      vacio="Tu cuenta de FACEIT está conectada, pero aún no registra partidas recientes de CS2."
    />
  );
}

function TarjetaValorant({ v, nick }: { v: ProgresoValorant | null; nick: string }) {
  const vinculado = Boolean(v && (v.activo || v.tier || v.riot));
  if (!v || !vinculado) return <SinVincular juego="VALORANT" texto="Vincula tu Riot ID (VantsTracker) para ver tu rango, RR, K/D y tus últimas partidas de VALORANT." />;
  const part = (v.partidas || []).slice(0, 6);
  const wins = part.filter((p) => p.victoria).length;
  const wr = part.length
    ? Math.round((wins / part.length) * 100)
    : v.competitivas && v.victorias != null ? Math.round((v.victorias / Math.max(1, v.competitivas)) * 100) : null;
  const kd = v.stats?.kd != null ? String(v.stats.kd) : null;
  const hs = v.stats?.hs != null ? Math.round(v.stats.hs) : null;
  const region = (v.region || "LATAM").toUpperCase();
  const fuente = v.fuente || "VantsTracker";
  const kpis: Kpi[] = [
    ["Rango", v.tier || "Sin rango"],
    [kd ? "K/D" : "RR", kd || (v.rr != null ? `${v.rr} RR` : "—")],
    [hs != null ? "HS" : "Pico", hs != null ? `${hs}%` : v.pico || v.tier || "—"],
    ["Winrate", wr != null ? `${wr}%` : "—"],
    ["Logros", `${v.logros.conseguidos}/${v.logros.total}`],
  ];
  return (
    <Tarjeta
      juego="VALORANT"
      fuente={`Datos reales · ${fuente}`}
      avatar={v.icono}
      nombre={v.riot || nick}
      subtitulo={`VALORANT · ${region}${v.tier ? " · " + v.tier : ""}`}
      kpis={kpis}
      filas={part.map((p) => ({
        victoria: p.victoria,
        titulo: [p.marcador || "—", p.mapa || ""].filter(Boolean).join(" · "),
        detalle: [`${p.kills}/${p.muertes}/${p.asistencias}`, p.agente, p.acs != null ? `ACS ${p.acs}` : null].filter(Boolean).join(" · "),
      }))}
      vacio={`Cuenta ${v.riot || "VALORANT"} sincronizada con ${fuente} (rango: ${v.tier || "sin rango"}). Para refrescarlo usa /stats general en el Discord de VANTS.`}
    />
  );
}

export function MisEstadisticas({ token, nick, entrar }: { token: string | null; nick: string; entrar: () => void }) {
  const [yo, setYo] = useState<YoFaceit | null>(null);
  const [valo, setValo] = useState<ProgresoValorant | null>(null);
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    const cargar = async () => {
      setCargando(true);
      const [a, b] = await Promise.all([fetchYoFaceit(token), fetchProgresoValorant(token)]);
      if (!vivo) return;
      setYo(a);
      setValo(b);
      // Las dos APIs sin respuesta: sin conexión o sesión caducada (no es «sin vincular»).
      setFallo(a === null && b === null);
      setCargando(false);
    };
    void cargar();
    const t = setInterval(() => void cargar(), 120_000);
    return () => { vivo = false; clearInterval(t); };
  }, [token]);

  return (
    <section className="pv-panel me-seccion" data-testid="mis-estadisticas">
      <div className="pv-card-cab">
        <h2 className="pv-card-t"><span className="pv-barras" aria-hidden><i /><i /><i /></span>Mis estadísticas</h2>
        <button type="button" className="pv-ver" onClick={() => openInApp("https://vants.cc/track")}>Ver en VANTS Track ›</button>
      </div>
      {!token ? (
        <div className="pv-card me-card me-sin">
          <div className="me-nombre">Tus números de CS2 y VALORANT</div>
          <p className="me-sub">Inicia sesión y vincula FACEIT o tu Riot ID para ver tus estadísticas reales.</p>
          <button type="button" className="fc-btn-red" onClick={entrar}>Iniciar sesión</button>
        </div>
      ) : cargando && !yo && !valo ? (
        <div className="pv-card pv-vacio">Cargando tus estadísticas…</div>
      ) : fallo ? (
        <div className="pv-card pv-vacio">No se pudieron cargar tus estadísticas. Revisa tu conexión o vuelve a iniciar sesión.</div>
      ) : (
        <div className="me-grid">
          <TarjetaCs2 yo={yo} />
          <TarjetaValorant v={valo} nick={nick} />
        </div>
      )}
    </section>
  );
}
