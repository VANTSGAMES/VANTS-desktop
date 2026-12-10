import { useEffect, useState, type ReactNode } from "react";
import { fetchProgresoValorant, openInApp, type JugadorItem, type ProgresoValorant } from "../lib/vantsApi";
import { PanelValorant, VISTAS, type Vista } from "./PanelValorant";

/**
 * Sección VALORANT del launcher (pestaña propia del menú lateral): menú de iconos a la
 * izquierda (Resumen, Combate, Agentes, Mapas, Armas, Clasificación) y el panel tipo
 * tracker a la derecha. Lee /int/progreso con la sesión del jugador.
 */

const ICONOS: Record<Vista, ReactNode> = {
  resumen: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>,
  combate: <svg viewBox="0 0 24 24"><path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 15l-3 3 2 2 3-3M17 15l3 3-2 2-3-3" /></svg>,
  agentes: <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7" /></svg>,
  mapas: <svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></svg>,
  armas: <svg viewBox="0 0 24 24"><path d="M3 8h15l2 2v2h-6l-1 2h-3l-1 4H6l1-4H5l-2-2z" /></svg>,
  clasificacion: <svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" /></svg>,
};
// Mismo orden que el menú de las capturas de referencia.
const ORDEN: Vista[] = ["resumen", "combate", "agentes", "mapas", "armas", "clasificacion"];

interface Props {
  token: string | null;
  jugadores: JugadorItem[];
  miNick: string;
  foto: string | null;
  insignias: number;
  jugar: (() => void) | null;
  entrar: () => void;
}

export function PaginaValorant({ token, jugadores, miNick, foto, insignias, jugar, entrar }: Props) {
  const [vista, setVista] = useState<Vista>("resumen");
  const [v, setV] = useState<ProgresoValorant | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    const cargar = async () => {
      setCargando(true);
      const r = await fetchProgresoValorant(token);
      if (vivo) { setV(r); setCargando(false); }
    };
    void cargar();
    const t = window.setInterval(() => void cargar(), 120_000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [token]);

  const titulo = VISTAS.find((x) => x.id === vista)?.label || "";
  const vinculado = Boolean(v?.riot);

  return (
    <div className="vp" data-testid="pagina-valorant">
      <nav className="vp-nav" aria-label="Secciones de VALORANT">
        <span className="vp-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg>
        </span>
        {ORDEN.map((id) => (
          <button key={id} type="button" className={"vp-nav-btn" + (vista === id ? " activo" : "")} onClick={() => setVista(id)} title={VISTAS.find((x) => x.id === id)?.label} aria-current={vista === id ? "page" : undefined}>
            {ICONOS[id]}
          </button>
        ))}
      </nav>

      <div className="vp-cuerpo">
        <header className="vp-cab">
          <div>
            <small>VALORANT · TRACKER VANTS</small>
            <h1>{titulo}</h1>
          </div>
          <div className="vp-yo">
            {v?.icono && <img src={v.icono} alt="" className="vp-yo-rango" />}
            <div><strong>{v?.riot || miNick || "Invitado"}</strong><small>{v?.tier ? `${v.tier}${v.rr != null ? ` · ${v.rr} RR` : ""}` : token ? "Sin rango" : "Sin sesión"}</small></div>
            <span className="vp-yo-av">{foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : <img src="./brand/vants-mark.png" alt="" />}</span>
          </div>
        </header>

        {!token ? (
          <div className="vd-card vp-aviso">
            <strong>Inicia sesión para ver tu VALORANT</strong>
            <p>Tus partidas, agentes, mapas y rango salen de tu cuenta de VANTS con tu Riot ID vinculado.</p>
            <button type="button" className="fc-btn-red" onClick={entrar}>Iniciar sesión</button>
          </div>
        ) : !cargando && v && !vinculado ? (
          <div className="vd-card vp-aviso">
            <strong>VALORANT sin vincular</strong>
            <p>Vincula tu Riot ID en vants.cc para ver tu rango, RR y tus partidas aquí. Agentes, armas y mapas ya los puedes ver.</p>
            <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular Riot ID</button>
          </div>
        ) : null}

        <PanelValorant
          v={v}
          cargando={cargando}
          propio
          jugadores={jugadores}
          miNick={miNick}
          insignias={insignias}
          jugar={jugar}
          vista={vista}
          sinPestanas
        />
      </div>
    </div>
  );
}
