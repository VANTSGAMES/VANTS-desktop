import { useEffect, useState } from "react";

/**
 * Miniaturas reales de los clips locales (un fotograma del propio vídeo).
 * 1) Proveedor de miniaturas del sistema (Windows/macOS) vía el puente de escritorio.
 * 2) Si no hay, se toma un fotograma con un <video> oculto y se dibuja en un canvas.
 * Se guardan en caché por ruta + fecha de modificación.
 */
export interface ClipLocalRef {
  path: string;
  mtimeMs: number;
}

const CLAVE = "vants.clipThumbs.v1";
const MAX_CACHE = 80;

type Cache = Record<string, { url: string; t: number }>;

function leerCache(): Cache {
  try {
    const raw = window.localStorage.getItem(CLAVE);
    const c = raw ? (JSON.parse(raw) as Cache) : {};
    return c && typeof c === "object" ? c : {};
  } catch {
    return {};
  }
}

function guardarCache(c: Cache): void {
  try {
    const entradas = Object.entries(c).sort((a, b) => b[1].t - a[1].t).slice(0, MAX_CACHE);
    window.localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(entradas)));
  } catch {
    /* almacenamiento lleno o no disponible: se regeneran en la próxima visita */
  }
}

export const claveMiniatura = (c: ClipLocalRef) => `${c.path}|${Math.round(c.mtimeMs)}`;

/** file:///C:/a b.mp4 a partir de una ruta de Windows o POSIX. */
export function rutaAUrlArchivo(ruta: string): string {
  const normal = ruta.replace(/\\/g, "/");
  const conBarra = normal.startsWith("/") ? normal : "/" + normal;
  return "file://" + encodeURI(conBarra).replace(/#/g, "%23").replace(/\?/g, "%3F");
}

/** Fotograma a ~1 s (o al 10 % si el clip es corto) como JPEG 480×270. */
export function fotogramaDeVideo(src: string, ancho = 480, alto = 270, timeoutMs = 8000): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    let hecho = false;
    const fin = (url: string | null) => {
      if (hecho) return;
      hecho = true;
      v.removeAttribute("src");
      v.load();
      resolve(url);
    };
    const t = window.setTimeout(() => fin(null), timeoutMs);
    v.muted = true;
    v.preload = "auto";
    v.crossOrigin = "anonymous";
    v.addEventListener("loadedmetadata", () => {
      const dur = Number.isFinite(v.duration) ? v.duration : 2;
      v.currentTime = Math.min(1, Math.max(0, dur * 0.1));
    });
    v.addEventListener("seeked", () => {
      try {
        const c = document.createElement("canvas");
        c.width = ancho;
        c.height = alto;
        const x = c.getContext("2d");
        if (!x || !v.videoWidth) return fin(null);
        // Recorte tipo "cover" para no deformar clips 9:16
        const r = Math.max(ancho / v.videoWidth, alto / v.videoHeight);
        const w = v.videoWidth * r, h = v.videoHeight * r;
        x.drawImage(v, (ancho - w) / 2, (alto - h) / 2, w, h);
        window.clearTimeout(t);
        fin(c.toDataURL("image/jpeg", 0.72));
      } catch {
        fin(null);
      }
    });
    v.addEventListener("error", () => fin(null));
    v.src = src;
  });
}

type PuenteMiniaturas = { clipThumb?: (p: string) => Promise<{ ok: boolean; dataUrl?: string }> } | null;

/** Mapa clave→dataURL que se va completando en segundo plano (2 a la vez). */
export function useMiniaturasClips(clips: ClipLocalRef[], puente: PuenteMiniaturas): Record<string, string> {
  const [mapa, setMapa] = useState<Record<string, string>>(() => {
    const c = leerCache();
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.url]));
  });

  useEffect(() => {
    let vivo = true;
    const pendientes = clips.filter((c) => !mapa[claveMiniatura(c)]);
    if (!pendientes.length) return undefined;
    const cola = [...pendientes];
    const trabajador = async () => {
      while (vivo && cola.length) {
        const c = cola.shift()!;
        let url: string | null = null;
        try {
          const r = puente?.clipThumb ? await puente.clipThumb(c.path) : null;
          if (r && r.ok && r.dataUrl) url = r.dataUrl;
        } catch {
          /* se intenta con el fotograma */
        }
        if (!url) url = await fotogramaDeVideo(rutaAUrlArchivo(c.path));
        if (!vivo || !url) continue;
        const k = claveMiniatura(c);
        setMapa((m) => ({ ...m, [k]: url! }));
        const cache = leerCache();
        cache[k] = { url, t: Date.now() };
        guardarCache(cache);
      }
    };
    void Promise.all([trabajador(), trabajador()]);
    return () => {
      vivo = false;
    };
    // Solo cuando cambia la lista de clips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips.map(claveMiniatura).join(",")]);

  return mapa;
}
