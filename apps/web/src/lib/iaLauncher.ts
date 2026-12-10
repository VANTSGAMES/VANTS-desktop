/**
 * VANTS IA en el launcher: órdenes que se ejecutan al momento dentro de VANTS PC
 * («saca clip», «abre VALORANT», «sube mi último clip a YouTube», «ve al ranking»…).
 * Lo que no es una orden se lo pregunta al asistente de int.vants.cc con el contexto del launcher.
 */
export type TabLauncher =
  | "inicio"
  | "torneos"
  | "lfg"
  | "juegos"
  | "clips"
  | "directos"
  | "ranking"
  | "tienda"
  | "perfil"
  | "planes"
  | "shield"
  | "ia"
  | "legal"
  | "valorant";

export type OrdenIA =
  | { accion: "clip" }
  | { accion: "subir"; youtube: boolean }
  | { accion: "juego"; id: string; nombre: string }
  | { accion: "tab"; tab: TabLauncher }
  | { accion: "shield" }
  | { accion: "voz"; activar: boolean }
  | { accion: "escanear" };

const JUEGOS: Array<[RegExp, string, string]> = [
  [/\bvalorant\b|\bvalo\b/, "valorant", "VALORANT"],
  [/\bcs\s?2\b|counter[\s-]?strike/, "cs2", "Counter-Strike 2"],
  [/\bfortnite\b/, "fortnite", "Fortnite"],
  [/\blol\b|league of legends|\bleague\b/, "lol", "League of Legends"],
  [/\bwarzone\b|call of duty|\bcod\b/, "warzone", "Call of Duty: Warzone"],
  [/rocket league/, "rocketleague", "Rocket League"],
  [/\bapex\b/, "apex", "Apex Legends"],
  [/\bsteam\b/, "steam", "Steam"],
];

const TABS: Array<[RegExp, TabLauncher]> = [
  [/\btorneos?\b|copas?/, "torneos"],
  [/\bscrims?\b|\blfg\b|\blft\b|buscar equipo/, "lfg"],
  [/\btienda\b|shop|merch/, "tienda"],
  [/\branking\b|clasificaci[oó]n|\btop\b|estad[ií]sticas/, "ranking"],
  [/\bperfil\b|mis insignias|\binsignias\b/, "perfil"],
  [/\bplanes\b|\bplan\b|suscripci[oó]n|\bpro\b|membres[ií]a/, "planes"],
  [/\bshield\b|anti.?cheat/, "shield"],
  [/\bterminos\b|\bprivacidad\b|\blegal\b|condiciones de (uso|servicio)/, "legal"],
  [/\bdirectos?\b|\bstreams?\b|en vivo/, "directos"],
  [/\bclips?\b/, "clips"],
  [/biblioteca|\bjuegos\b/, "juegos"],
  [/\binicio\b|portada/, "inicio"],
];

const normalizar = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim();

/** Devuelve la orden que pide el texto, o null si es una pregunta para la IA. */
export function interpretarOrden(texto: string): OrdenIA | null {
  const t = normalizar(texto);
  if (!t || t.length > 140) return null;
  if (/^(saca|guarda|graba|captura|clipea)( un| el| ese| este)? clip\b|^clip (eso|esto|ya)\b|^clipea(lo)?\b/.test(t)) return { accion: "clip" };
  if (/\b(sube|subir|publica|publicar|manda)\b.*\b(ultimo|ultima|nuevo)\b.*\b(clip|jugada|video)\b/.test(t))
    return { accion: "subir", youtube: /youtube|\byt\b/.test(t) };
  if (/\b(activa|enciende|pon)\b.*\bvoz\b/.test(t)) return { accion: "voz", activar: true };
  if (/\b(desactiva|apaga|quita)\b.*\bvoz\b/.test(t)) return { accion: "voz", activar: false };
  if (/\b(verifica|comprueba|revisa|analiza|escanea)\b.*\b(shield|anti.?cheat|integridad)\b/.test(t)) return { accion: "shield" };
  if (/\b(busca|escanea|detecta|actualiza)\b.*\bclips\b/.test(t)) return { accion: "escanear" };
  const verboJuego = t.match(/^(abre|abrir|lanza|lanzar|inicia|iniciar|arranca|juega|jugar|quiero jugar|vamos a jugar)( a| al)? (.+)$/);
  if (verboJuego) {
    for (const [re, id, nombre] of JUEGOS) if (re.test(verboJuego[3])) return { accion: "juego", id, nombre };
  }
  const verboTab = t.match(/^(ve|ir|vamos|abre|abrir|muestra|muestrame|ensename|llevame|pasa)( a| al| la| el| mi| mis)*( pestana| seccion| pagina)?( de| del)? (.+)$/);
  if (verboTab) {
    for (const [re, tab] of TABS) if (re.test(verboTab[5])) return { accion: "tab", tab };
  }
  return null;
}

/** Contexto corto del launcher para el asistente (va delante del mensaje; máx. ~300 caracteres). */
export function contextoLauncher(c: {
  tab: string; sesion: boolean; rango?: string | null; xp?: number | null; clipsLocales: number;
  clipperActivo: boolean; vozActiva: boolean; subidaAuto: boolean; shield?: string | null;
}): string {
  const partes = [
    `VANTS PC (launcher de escritorio) · pestaña ${c.tab}`,
    c.sesion ? `sesión iniciada${c.rango ? ` · rango ${c.rango}${c.xp != null ? ` (${c.xp} XP)` : ""}` : ""}` : "sin sesión",
    `${c.clipsLocales} clips en el PC`,
    `Clipper ${c.clipperActivo ? "activo" : "parado"}`,
    `voz «saca clip» ${c.vozActiva ? "activa" : "apagada"}`,
    `subida automática ${c.subidaAuto ? "activa" : "apagada"}`,
    c.shield ? `Shield ${c.shield}` : "",
  ].filter(Boolean);
  return `[${partes.join(" · ")}]`.slice(0, 300);
}

export const SUGERENCIAS_IA = [
  "Saca clip",
  "Sube mi último clip a YouTube",
  "Abre VALORANT",
  "Verifica el Shield",
  "¿Cómo subo de rango en VANTS?",
  "Dame consejos para mejorar mi aim",
  "¿Qué incluye el plan PRO?",
  "Ve al ranking",
];
