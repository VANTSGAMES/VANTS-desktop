import { useEffect, useMemo, useState } from "react";
import { openInApp, type LfgDesktopItem, type TorneoDesktopItem } from "../lib/vantsApi";

const GAMES_FILTER = [
  { id: "", label: "Todos" },
  { id: "valorant", label: "VALORANT" },
  { id: "cs2", label: "CS2" },
  { id: "fortnite", label: "Fortnite" },
  { id: "lol", label: "LoL" },
  { id: "warzone", label: "Warzone" },
  { id: "fc27", label: "FC 27" },
];

function formatDateEs(iso?: string | null): string {
  if (!iso) return "Fecha por confirmar";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Fecha por confirmar";
  return d.toLocaleDateString("es-VE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function formatPrize(p?: TorneoDesktopItem["prize"]): string {
  if (!p) return "Puntos VANTS";
  if (p.label) return p.label;
  if (p.value && p.value > 0) return `${p.value.toLocaleString("es-VE")} ${p.currency || "USD"}`;
  return "Puntos VANTS";
}

/* ============================================================================
   1. TORNEOS PANEL (FACEIT Desktop Tournaments List + VANTS Región & Premio)
   ============================================================================ */
export function TorneosDesktopPanel({
  torneos,
  loading,
  selectedGame,
  estadoInicial = "all",
  onRefresh,
}: {
  torneos: TorneoDesktopItem[];
  loading: boolean;
  selectedGame: string;
  /** Filtro con el que se abre (Agenda del lateral = próximos, Resultados = finalizados). */
  estadoInicial?: "upcoming" | "ongoing" | "finished" | "all";
  onRefresh: () => void;
}) {
  const [game, setGame] = useState(selectedGame || "");
  const [estado, setEstado] = useState<"upcoming" | "ongoing" | "finished" | "all">(estadoInicial);
  useEffect(() => setEstado(estadoInicial), [estadoInicial]);
  const [region, setRegion] = useState("");
  const [q, setQ] = useState("");

  const regiones = useMemo(() => {
    const s = new Set<string>(["LATAM", "Europa", "NA", "Global"]);
    for (const t of torneos) if (t.region) s.add(t.region);
    return Array.from(s);
  }, [torneos]);

  const filtrados = useMemo(() => {
    const term = q.trim().toLowerCase();
    return torneos.filter((t) => {
      if (estado !== "all" && t.estado !== estado) return false;
      if (game && (t.game?.slug || "").toLowerCase() !== game) return false;
      if (region && (t.region || "LATAM").toLowerCase() !== region.toLowerCase()) return false;
      if (term && !t.nombre.toLowerCase().includes(term) && !(t.region || "").toLowerCase().includes(term)) return false;
      return true;
    });
  }, [torneos, estado, game, region, q]);

  const openCount = torneos.filter((t) => t.estado === "upcoming").length;
  const liveCount = torneos.filter((t) => t.estado === "ongoing").length;

  return (
    <div className="fc-view-stack" data-testid="desktop-torneos-panel">
      <div className="fc-section-head">
        <div>
          <span className="fc-eyebrow">CIRCUITO VANTS</span>
          <h1 className="fc-page-title">Torneos oficiales</h1>
        </div>
        <div className="fc-head-actions">
          <button type="button" className="fc-btn-ghost" onClick={onRefresh}>Actualizar</button>
          <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/torneos/crear")}>
            + Crear torneo
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="fc-kpi-row3">
        <div className="fc-kpi-box">
          <span className="fc-kpi-ico red">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18 4h-2V3H8v1H6a2 2 0 00-2 2v2a4 4 0 004 4h.3A5 5 0 0011 14.9V18H8v2h8v-2h-3v-3.1A5 5 0 0015.7 12h.3a4 4 0 004-4V6a2 2 0 00-2-2z" /></svg>
          </span>
          <div>
            <strong>{openCount}</strong>
            <span>Inscripción abierta</span>
          </div>
        </div>
        <div className="fc-kpi-box">
          <span className="fc-kpi-ico gold">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <div>
            <strong>{liveCount}</strong>
            <span>En curso ahora</span>
          </div>
        </div>
        <div className="fc-kpi-box">
          <span className="fc-kpi-ico">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg>
          </span>
          <div>
            <strong>{torneos.length}</strong>
            <span>Torneos totales</span>
          </div>
        </div>
      </div>

      {/* Filters (FACEIT row style) */}
      <div className="fc-filter-bar">
        <div className="fc-pill-group">
          {([
            ["all", `TODOS (${torneos.length})`],
            ["upcoming", `PRÓXIMOS (${openCount})`],
            ["ongoing", `EN CURSO (${liveCount})`],
            ["finished", "FINALIZADOS"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`fc-pill ${estado === id ? "active" : ""}`}
              onClick={() => setEstado(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="fc-filter-controls">
          <select className="fc-select" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Juego">
            {GAMES_FILTER.map((g) => <option key={g.id || "all"} value={g.id}>{g.id ? g.label : "Todos los juegos"}</option>)}
          </select>
          <select className="fc-select" value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Región">
            <option value="">Todas las regiones</option>
            {regiones.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <input
            type="search"
            className="fc-input"
            placeholder="Buscar torneo o región…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {/* Tournament rows */}
      {loading ? (
        <div className="fc-empty-card">Cargando torneos del circuito VANTS…</div>
      ) : filtrados.length === 0 ? (
        <div className="fc-empty-card">
          <strong>No hay torneos con este filtro</strong>
          <p>Prueba quitando los filtros o abre el calendario oficial en VANTS.</p>
          <button type="button" className="fc-btn-red" onClick={() => { setGame(""); setEstado("all"); setRegion(""); setQ(""); }}>
            Ver todos los torneos
          </button>
        </div>
      ) : (
        <div className="fc-list-rows">
          {filtrados.map((t) => (
            <div key={t.slug} className="fc-trow">
              <div className="fc-trow-main">
                <div className="fc-trow-meta">
                  <span className={`fc-badge ${t.estado === "ongoing" ? "live" : ""}`}>
                    {t.estado === "ongoing" ? "EN CURSO" : t.estado === "finished" ? "FINALIZADO" : "PRÓXIMO"}
                  </span>
                  <span className="fc-trow-game">{(t.game?.nombre || t.game?.slug || "VANTS").toUpperCase()}</span>
                  <span className="fc-trow-date">{formatDateEs(t.inicia_at)}</span>
                </div>
                <strong className="fc-trow-title">{t.nombre}</strong>
                <span className="fc-trow-sub">Organizado por VANTS GAMES · {t.formato || "Eliminación simple"}</span>
              </div>

              <div className="fc-trow-stats">
                <div className="fc-trow-stat">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#f5c044" aria-hidden="true"><path d="M18 4h-2V3H8v1H6a2 2 0 00-2 2v2a4 4 0 004 4h.3A5 5 0 0011 14.9V18H8v2h8v-2h-3v-3.1A5 5 0 0015.7 12h.3a4 4 0 004-4V6a2 2 0 00-2-2z" /></svg>
                  <span>{formatPrize(t.prize)}</span>
                </div>
                <div className="fc-trow-stat">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg>
                  <span>{t.region || "LATAM"}</span>
                </div>
                <div className="fc-trow-stat mono">
                  <span>{t.inscritos ?? 0}/{t.max_equipos ?? 16}</span>
                </div>
                <button
                  type="button"
                  className="fc-btn-red sm"
                  onClick={() => openInApp(`https://vants.cc/torneos/${t.slug}`)}
                >
                  Inscribirse →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. SCRIMS & LFG PANEL (Conectado en vivo a https://vants.cc/int/community/lfg)
   ============================================================================ */
export function LfgDesktopPanel({
  listings,
  loading,
  onRefresh,
}: {
  listings: LfgDesktopItem[];
  loading: boolean;
  onRefresh: () => void;
}) {
  const [game, setGame] = useState("");
  const [tipo, setTipo] = useState("");

  const items = useMemo(
    () =>
      listings.filter((x) => {
        if (game && x.gameSlug !== game) return false;
        if (tipo && x.type !== tipo) return false;
        return true;
      }),
    [listings, game, tipo],
  );

  return (
    <div className="fc-view-stack" data-testid="desktop-lfg-panel">
      <div className="fc-section-head">
        <div>
          <span className="fc-eyebrow">BUSCADOR COMPETITIVO</span>
          <h1 className="fc-page-title">Scrims &amp; Buscar equipo (LFG)</h1>
        </div>
        <div className="fc-head-actions">
          <button type="button" className="fc-btn-ghost" onClick={onRefresh}>Actualizar</button>
          <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/comunidad/lfg")}>
            + Publicar anuncio
          </button>
        </div>
      </div>

      <div className="fc-filter-bar">
        <div className="fc-pill-group">
          {GAMES_FILTER.map((g) => (
            <button
              key={g.id || "all"}
              type="button"
              className={`fc-pill ${game === g.id ? "active" : ""}`}
              onClick={() => setGame(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="fc-pill-group">
          {([
            ["", "Todos"],
            ["lft", "LFT · Equipo"],
            ["lfg", "LFG · Jugador"],
            ["scrim", "Scrims"],
          ] as const).map(([id, label]) => (
            <button
              key={id || "all"}
              type="button"
              className={`fc-pill ${tipo === id ? "active" : ""}`}
              onClick={() => setTipo(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="fc-empty-card">Conectando con el buscador LFG de VANTS…</div>
      ) : items.length === 0 ? (
        <div className="fc-empty-card">
          <strong>Todavía no hay anuncios activos</strong>
          <p>Sé el primero en publicar tu perfil LFT, abrir cupos para tu roster o pactar un scrim en VANTS.</p>
          <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/comunidad/lfg")}>
            Publicar primer anuncio →
          </button>
        </div>
      ) : (
        <div className="fc-lfg-grid">
          {items.map((it) => (
            <article key={it.id} className="fc-lfg-card">
              <div className="fc-trow-meta">
                <span className="fc-badge live">{it.type.toUpperCase()}</span>
                <span className="fc-trow-game">{it.gameSlug.toUpperCase()}</span>
                <span className="fc-trow-date">{it.region}</span>
              </div>
              <strong className="fc-trow-title">{it.title}</strong>
              <p className="fc-trow-sub">
                {it.authorNick}
                {it.teamName ? ` · ${it.teamName}` : ""} · Rol: {it.roleNeeded} · Rango: {it.rankLevel}
              </p>
              <div className="fc-lfg-foot">
                <span className="fc-trow-date">{it.schedule}</span>
                <button type="button" className="fc-btn-red sm" onClick={() => openInApp("https://vants.cc/comunidad/lfg")}>
                  Solicitar →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. TIENDA VANTS (MUY PRONTO · SOLO LOGO OFICIAL DE VANTS)
   ============================================================================ */
const TIENDA_PREVIEW = [
  { id: "pase-s4", title: "PASE S4 · Temporada", sub: "Beneficios de temporada e insignia oficial.", glow: "rgba(255,31,61,0.28)" },
  { id: "vants-pro", title: "VANTS PRO", sub: "Cola prioritaria y torneos propios en el circuito.", glow: "rgba(139,92,246,0.26)" },
  { id: "creditos", title: "Packs de Créditos", sub: "Créditos digitales para clips IA y herramientas.", glow: "rgba(245,192,68,0.24)" },
  { id: "merch", title: "Merch Oficial · Colección 01", sub: "Jerseys, hoodies y accesorios oficiales VANTS.", glow: "rgba(59,130,246,0.24)" },
];

export function TiendaDesktopPanel({ onGoPlanes }: { onGoPlanes: () => void }) {
  return (
    <div className="fc-view-stack" data-testid="desktop-tienda-panel">
      <div className="fc-soon-banner">
        <div className="fc-soon-left">
          <div className="fc-soon-mark">
            <img src="./brand/vants-mark.png" alt="VANTS" width={30} height={30} />
          </div>
          <div>
            <span className="fc-soon-pill">● MUY PRONTO</span>
            <h1 className="fc-page-title">
              TIENDA OFICIAL VANTS · <span style={{ color: "var(--red)" }}>MUY PRONTO</span>
            </h1>
            <p className="fc-trow-sub">
              Estamos preparando el lanzamiento oficial de la tienda en VANTS PC con pases, recompensas y merch oficial.
            </p>
          </div>
        </div>
        <button type="button" className="fc-btn-red" onClick={onGoPlanes}>
          Ver planes activos →
        </button>
      </div>

      <div className="fc-shop-grid">
        {TIENDA_PREVIEW.map((item) => (
          <article key={item.id} className="fc-shop-card">
            <div
              className="fc-shop-thumb"
              style={{ background: `radial-gradient(220px 130px at 50% 48%, ${item.glow}, #0a0a0f 75%)` }}
            >
              <img src="./brand/vants-mark.png" alt={item.title} className="fc-shop-logo" />
              <span className="fc-badge live" style={{ position: "absolute", left: 10, top: 10 }}>
                MUY PRONTO
              </span>
            </div>
            <div className="fc-shop-body">
              <strong>{item.title}</strong>
              <p>{item.sub}</p>
              <div className="fc-shop-foot">
                <span className="fc-shop-price">
                  <img src="./brand/vants-mark.png" alt="" width={16} height={16} />
                  <span>Muy pronto</span>
                </span>
                <span className="fc-soon-tag">MUY PRONTO</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
