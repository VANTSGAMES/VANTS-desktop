import { useEffect, useRef, useState } from "react";
import type { TabLauncher } from "../lib/iaLauncher";

/**
 * Botón «Más» del menú de iconos: abre el resto del launcher (biblioteca, Shield,
 * ranking, tienda, perfil…). Sustituye al menú lateral antiguo.
 */
export interface MenuAppProps {
  ir: (tab: TabLauncher) => void;
  isPc: boolean;
  conSesion: boolean;
  shieldAlerta: boolean;
  entrar: () => void;
  cerrarSesion: () => void;
  /** Abre hacia arriba (abajo del menú) o hacia abajo. */
  arriba?: boolean;
}

export function MenuApp(p: MenuAppProps) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fuera); document.removeEventListener("keydown", esc); };
  }, [abierto]);

  const grupos: { titulo: string; items: { label: string; tab: TabLauncher; pill?: string; solo?: boolean }[] }[] = [
    { titulo: "Jugar", items: [
      { label: "Biblioteca de juegos", tab: "juegos", solo: !p.isPc },
      { label: "Ranking global", tab: "ranking" },
      { label: "Buscar equipo y scrims", tab: "lfg" },
      { label: "VANTS Shield", tab: "shield", pill: p.shieldAlerta ? "!" : "OK", solo: !p.isPc },
    ] },
    { titulo: "Comunidad", items: [
      { label: "Directos", tab: "directos" },
      { label: "Clips", tab: "clips" },
      { label: "Torneos", tab: "torneos" },
    ] },
    { titulo: "Cuenta", items: [
      { label: "Marketplace", tab: "tienda" },
      { label: "Planes PRO", tab: "planes" },
      { label: "Mi perfil", tab: "perfil" },
      { label: "Términos y privacidad", tab: "legal" },
    ] },
  ];
  const ir = (t: TabLauncher) => { setAbierto(false); p.ir(t); };

  return (
    <div className="ma" ref={caja}>
      <button type="button" className={"vp-nav-btn" + (abierto ? " activo" : "")} onClick={() => setAbierto(!abierto)} title="Más secciones" aria-label="Más secciones" aria-expanded={abierto}>
        <svg viewBox="0 0 24 24"><circle cx="5" cy="5" r="1.6" /><circle cx="12" cy="5" r="1.6" /><circle cx="19" cy="5" r="1.6" /><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /><circle cx="5" cy="19" r="1.6" /><circle cx="12" cy="19" r="1.6" /><circle cx="19" cy="19" r="1.6" /></svg>
      </button>
      {abierto && (
        <div className={"ma-panel" + (p.arriba === false ? " abajo" : "")} role="menu">
          {grupos.map((g) => (
            <div key={g.titulo} className="ma-grupo">
              <small>{g.titulo}</small>
              {g.items.filter((i) => !i.solo).map((i) => (
                <button key={i.tab} type="button" role="menuitem" onClick={() => ir(i.tab)}>
                  <span>{i.label}</span>{i.pill && <em className={i.pill === "!" ? "alerta" : undefined}>{i.pill}</em>}
                </button>
              ))}
            </div>
          ))}
          <div className="ma-grupo">
            {p.conSesion
              ? <button type="button" role="menuitem" className="ma-salir" onClick={() => { setAbierto(false); p.cerrarSesion(); }}>Cerrar sesión</button>
              : <button type="button" role="menuitem" onClick={() => { setAbierto(false); p.entrar(); }}>Iniciar sesión</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Menú de iconos fijo para las pantallas fuera de la portada. */
export function RailIconos(p: MenuAppProps & { tab: TabLauncher }) {
  const atajos: { tab: TabLauncher; label: string; d: string }[] = [
    { tab: "inicio", label: "Inicio", d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
    ...(p.isPc ? [{ tab: "juegos" as TabLauncher, label: "Biblioteca", d: "M6 9h12a4 4 0 0 1 0 8l-2-2H8l-2 2a4 4 0 0 1 0-8zM8 11v3M6.5 12.5h3M15 12h.01M17 14h.01" }] : []),
    { tab: "clips", label: "Clips", d: "M4 7h16v12H4zM4 7l3-3h10l3 3M10 10l5 3-5 3z" },
    { tab: "torneos", label: "Torneos", d: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 20h8" },
    { tab: "directos", label: "Directos", d: "M12 12h.01M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8" },
    ...(p.isPc ? [{ tab: "shield" as TabLauncher, label: "VANTS Shield", d: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" }] : []),
  ];
  return (
    <nav className="vp-nav ri" aria-label="Menú de VANTS">
      <button type="button" className="vp-logo ri-logo" onClick={() => p.ir("inicio")} aria-label="Inicio" title="Inicio">
        <svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg>
      </button>
      <div className="vp-nav-iconos">
        {atajos.map((a) => (
          <button key={a.tab} type="button" className={"vp-nav-btn" + (p.tab === a.tab ? " activo" : "")} onClick={() => p.ir(a.tab)} title={a.label} aria-label={a.label} aria-current={p.tab === a.tab ? "page" : undefined}>
            <svg viewBox="0 0 24 24"><path d={a.d} /></svg>
          </button>
        ))}
      </div>
      <MenuApp {...p} />
    </nav>
  );
}
