import { useEffect, useMemo, useRef, useState } from "react";
import { DEF_V1, canvasEmblema } from "../lib/emblemaV1";
import { RANGOS, rangoDeXp, type Rango } from "../lib/rangos";

/**
 * Rangos e insignias VANTS en el launcher (mismo motor que vants.cc):
 * emblema 2D en canvas y visor 3D (Three.js, carga diferida) con giro y arrastre.
 */
const motor = () => import("../lib/insignia3d");

/** Emblema 2D (rango o insignia) dibujado con el motor V1. */
export function Emblema({ code, size = 48, bloqueado = false, titulo }: { code: string; size?: number; bloqueado?: boolean; titulo?: string }) {
  const src = useMemo(() => {
    const d = DEF_V1[code.toUpperCase()] || DEF_V1[code];
    if (!d) return null;
    try {
      return canvasEmblema(d, size * 2, { bloqueada: bloqueado }).toDataURL("image/png");
    } catch {
      return null;
    }
  }, [code, size, bloqueado]);
  if (!src) return <span className="pro-emblema-vacio" style={{ width: size, height: size }} />;
  return <img src={src} width={size} height={size} alt={titulo || code} title={titulo} className="pro-emblema" draggable={false} style={{ width: size, height: size }} />;
}

/** Emblema del rango que corresponde a una XP. */
export function EmblemaRangoXp({ xp, size = 40 }: { xp: number; size?: number }) {
  const r = rangoDeXp(xp).actual;
  return <Emblema code={r.code} size={size} titulo={`Rango ${r.nombre}`} />;
}

/** Visor 3D en vivo de un emblema (se puede arrastrar para girarlo). */
export function VisorEmblema3D({ code, size = 240 }: { code: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [sin3d, setSin3d] = useState(false);
  useEffect(() => {
    let vivo = true;
    let visor: { fin: () => void } | null = null;
    motor()
      .then((m) => {
        if (!vivo || !ref.current) return;
        if (!m.webglDisponible()) return setSin3d(true);
        visor = m.montarVisor(ref.current, code, { arrastre: true });
      })
      .catch(() => setSin3d(true));
    return () => {
      vivo = false;
      visor?.fin();
    };
  }, [code]);
  return (
    <div ref={ref} className="pro-visor3d" style={{ width: size, height: size }} aria-label={`Emblema ${code} en 3D`}>
      {sin3d && <Emblema code={code} size={Math.round(size * 0.7)} />}
    </div>
  );
}

/** Tarjeta "Tu rango VANTS": emblema 3D, progreso al siguiente y escalera de rangos. */
export function TarjetaRango({ xp }: { xp: number }) {
  const e = rangoDeXp(xp);
  const [ver, setVer] = useState<Rango>(e.actual);
  useEffect(() => setVer(e.actual), [e.actual.code]);
  return (
    <section className="pro-rango" style={{ ["--c" as string]: ver.color }}>
      <div className="pro-rango-visor">
        <VisorEmblema3D key={ver.code} code={ver.code} size={210} />
        <div className="pro-rango-nombre" style={{ color: ver.color }}>{ver.nombre}</div>
        <div className="pro-rango-sub">Desde {ver.desde.toLocaleString("es-ES")} XP · arrastra para girar</div>
      </div>
      <div className="pro-rango-info">
        <div className="eyebrow">RANGO VANTS</div>
        <h2 className="pro-rango-titulo">
          {e.actual.nombre} <span>· {xp.toLocaleString("es-ES")} XP</span>
        </h2>
        <div className="pro-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(e.progreso * 100)}>
          <span style={{ width: `${Math.max(4, Math.round(e.progreso * 100))}%` }} />
        </div>
        <p className="card-meta">
          {e.siguiente ? `Faltan ${e.faltan.toLocaleString("es-ES")} XP para ${e.siguiente.nombre}.` : "Has alcanzado el rango máximo del circuito."} Ganas XP en torneos, misiones semanales, logros y comunidad.
        </p>
        <div className="pro-escalera">
          {RANGOS.map((r) => (
            <button
              key={r.code}
              type="button"
              className={`pro-peldano ${r.code === ver.code ? "activo" : ""} ${xp >= r.desde ? "logrado" : ""}`}
              onClick={() => setVer(r)}
              title={`${r.nombre} · desde ${r.desde.toLocaleString("es-ES")} XP`}
            >
              <Emblema code={r.code} size={40} bloqueado={xp < r.desde} />
              <span>{r.nombre}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
