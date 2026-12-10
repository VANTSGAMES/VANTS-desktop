import { Emblema, EmblemaRangoXp, TarjetaRango, VisorEmblema3D } from "./components/Rangos";
import { rangoDeXp } from "./lib/rangos";
import { useMiniaturasClips, claveMiniatura } from "./lib/clipThumbs";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { VantsClipperPanel } from "./components/VantsClipperPanel";
import { AutomatizacionPanel } from "./components/AutomatizacionPanel";
import { VantsIA } from "./components/VantsIA";
import { LoginGate } from "./components/LoginGate";
import { LegalConsent, LegalPanel } from "./components/LegalPanel";
import { legalAceptado, registrarAceptacion } from "./lib/legal";
import { LfgDesktopPanel, TiendaDesktopPanel, TorneosDesktopPanel } from "./components/TorneosLfgPanel";
import { contextoLauncher, type OrdenIA, type TabLauncher } from "./lib/iaLauncher";
import type { NubeEntrada } from "@banter/core";
import {
  IconBolt,
  IconBookmark,
  IconChevronLeft,
  IconChevronRight,
  IconFlame,
  IconGlobe,
  IconHeart,
  IconVideoCam,
  IconBroadcast,
  IconCalendar,
  IconCheck,
  IconClapper,
  IconCopy,
  IconCrosshair,
  IconCrown,
  IconDiscord,
  IconExternal,
  IconFilm,
  IconGear,
  IconHeadset,
  IconRocket,
  IconFolder,
  IconGamepad,
  IconHome,
  IconLiveDot,
  IconLogout,
  IconMail,
  IconPlay,
  IconPulse,
  IconRefresh,
  IconSearch,
  IconShield,
  IconStar,
  IconTrophy,
  IconUser,
  IconUserPlus,
  IconUsers,
  IconWinClose,
  IconWinMax,
  IconWinMin,
  SparklineArea,
} from "./components/CarbonIcons";
import {
  fetchClipsComunidad,
  fetchDirectos,
  fetchEquiposFaceit,
  fetchInsignias,
  fetchJugadores,
  fetchLfgListings,
  fetchMisInsignias,
  fetchPerfilPublico,
  fetchTorneos,
  getDesktopBridge,
  getSavedSession,
  openInApp,
  openUrl,
  saveSession,
  startEmailOtp,
  verifyEmailOtp,
  type AuthSession,
  type ClipComunidadItem,
  type DirectoItem,
  type EquipoFaceitItem,
  type InsigniaCatalogItem,
  type JugadorItem,
  type LfgDesktopItem,
  type LocalClipItem,
  type PerfilPublicoData,
  type ShieldReport,
  type TorneoDesktopItem,
  iniciarCheckout,
} from "./lib/vantsApi";

type ClipsPcTab = "mis" | "comunidad" | "destacados" | "favoritos";

interface ClipView {
  id: string;
  title: string;
  game: string;
  gameKey: string | null;
  author: string;
  when: string;
  ts: number;
  thumb: string | null;
  source: "local" | "comunidad";
  path?: string;
  badge: string;
  onPlay: () => void;
}

const CLIP_GAME_FILTERS: { id: string; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "valorant", label: "Valorant" },
  { id: "cs2", label: "CS2" },
  { id: "fortnite", label: "Fortnite" },
  { id: "lol", label: "LoL" },
  { id: "warzone", label: "Warzone" },
];

function clipGameKey(raw: string): string | null {
  const g = (raw || "").toLowerCase();
  if (g.includes("valorant")) return "valorant";
  if (g.includes("cs2") || g.includes("counter")) return "cs2";
  if (g.includes("fortnite")) return "fortnite";
  if (g.includes("league") || g === "lol") return "lol";
  if (g.includes("warzone") || g.includes("call of duty")) return "warzone";
  if (g.includes("fc") || g.includes("fifa")) return "fc27";
  return null;
}

function timeAgoEs(ts: number): string {
  if (!ts || Number.isNaN(ts)) return "reciente";
  const diff = Math.max(0, Date.now() - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `hace ${d} ${d === 1 ? "día" : "días"}`;
  const mo = Math.floor(d / 30);
  return `hace ${mo} ${mo === 1 ? "mes" : "meses"}`;
}

type TabId = TabLauncher;

const NOMBRE_TAB: Record<TabId, string> = {
  inicio: "Inicio", torneos: "Torneos", lfg: "Scrims & LFG", juegos: "Biblioteca", clips: "Clips PC",
  directos: "Directos", ranking: "Ranking", tienda: "Tienda", perfil: "tu Perfil", planes: "Planes",
  shield: "VANTS Shield", ia: "VANTS IA", legal: "Legal y privacidad",
};

const ERRORES_NUBE: Record<string, string> = {
  sin_sesion: "inicia sesión en Perfil",
  clip_demasiado_grande: "supera los 95 MB",
  formato_no_admitido: "formato no admitido",
  archivo_no_encontrado: "el archivo ya no existe",
  demasiadas_subidas: "límite diario de subidas",
  creditos_insuficientes: "no tienes créditos suficientes",
  limite_subidas_dia: "límite diario de YouTube",
  youtube_no_conectado: "conecta YouTube en Clips PC",
  ruta_no_permitida: "carpeta no permitida",
  en_curso: "ya se está subiendo",
};
type GameCategory = "todos" | "fps" | "royale" | "moba";

interface PlanCard {
  id: string;
  nombre: string;
  badge: string;
  sub: string;
  color: string;
  destacado?: boolean;
  precio: string;
  checkout: { period: "mo" | "yr" | "one_time"; label: string }[] | null;
  beneficios: string[];
}

const PLANES_VANTS: PlanCard[] = [
  {
    id: "pro",
    nombre: "VANTS PRO",
    badge: "MÁS POPULAR",
    sub: "Todo lo competitivo desbloqueado para subir de rango.",
    color: "#ff0d2e",
    destacado: true,
    precio: "4,99 € / mes · 39,99 € / año",
    checkout: [
      { period: "mo", label: "Mensual · 4,99 €" },
      { period: "yr", label: "Anual · 39,99 €" },
    ],
    beneficios: [
      "Insignia PRO en tu ficha y sello PRO junto a tu nick",
      "Cola prioritaria en VANTS Ranked",
      "Inscripciones sin fee en torneos abiertos",
      "Marcos y tarjetas premium",
    ],
  },
  {
    id: "creator",
    nombre: "VANTS CREATOR",
    badge: "CREADORES",
    sub: "Para quienes muestran la arena: clips, streams y comunidad.",
    color: "#dce2ec",
    precio: "9,99 € / mes · 79,99 € / año",
    checkout: [
      { period: "mo", label: "Mensual · 9,99 €" },
      { period: "yr", label: "Anual · 79,99 €" },
    ],
    beneficios: [
      "Insignia y sello CREATOR",
      "Canal de clips verificado",
      "Destacado en la sala de jugadores",
      "Soporte directo y kit de overlays de marca",
    ],
  },
  {
    id: "pase",
    nombre: "PASE S4",
    badge: "TEMPORADA",
    sub: "Un solo pago para toda la temporada S4 (180 días).",
    color: "#38bdf8",
    precio: "7,99 € · pago único",
    checkout: [{ period: "one_time", label: "Comprar pase · 7,99 €" }],
    beneficios: [
      "Insignia PLUS en tu ficha",
      "Sello PRO junto a tu nick",
      "Inscripciones sin fee en torneos abiertos",
    ],
  },
  {
    id: "socio",
    nombre: "SOCIO VANTS",
    badge: "INVITACIÓN",
    sub: "El programa de socios de la marca.",
    color: "#f5c044",
    precio: "Solo por invitación",
    checkout: null,
    beneficios: [
      "Insignia PARTNER en tu ficha",
      "Voto en decisiones del circuito",
      "Acceso al Discord privado",
      "Descuentos en la tienda oficial",
    ],
  },
];

const DEFAULT_INSIGNIAS: InsigniaCatalogItem[] = [
  {
    code: "MEMBER",
    nombre: "Miembro VANTS",
    categoria: "comunidad",
    rareza: "common",
    color: "#9aa4b8",
    forma: "shield",
    icono: "shield",
    descripcion: "Registrado oficialmente en la comunidad competitiva VANTS.",
    requisito: "Crear cuenta en VANTS",
  },
  {
    code: "FOUNDER",
    nombre: "Fundador VANTS",
    categoria: "honor",
    rareza: "legendary",
    color: "#f5c044",
    forma: "crown",
    icono: "crown",
    descripcion: "Miembro fundador de la primera generación de VANTS GAMES.",
    requisito: "Primera temporada VANTS",
  },
  {
    code: "FACEIT_LINKED",
    nombre: "Competidor FACEIT",
    categoria: "competitivo",
    rareza: "rare",
    color: "#ff6b1a",
    forma: "hexagon",
    icono: "crosshair",
    descripcion: "Cuenta de FACEIT CS2 vinculada y verificada en el Ranking.",
    requisito: "Vincular FACEIT",
  },
  {
    code: "VALORANT_LINKED",
    nombre: "Agente VALORANT",
    categoria: "competitivo",
    rareza: "rare",
    color: "#ff4655",
    forma: "diamond",
    icono: "val",
    descripcion: "Riot ID vinculado con seguimiento de rango y RR.",
    requisito: "Vincular Riot ID",
  },
  {
    code: "FORTNITE_LINKED",
    nombre: "Competidor Fortnite",
    categoria: "competitivo",
    rareza: "rare",
    color: "#38bdf8",
    forma: "hexagon",
    icono: "bolt",
    descripcion: "Cuenta de Epic Games vinculada al circuito VANTS.",
    requisito: "Vincular Epic Games",
  },
  {
    code: "PRO",
    nombre: "VANTS PRO",
    categoria: "membresia",
    rareza: "epic",
    color: "#ff0d2e",
    forma: "octagon",
    icono: "flame",
    descripcion: "Suscriptor activo de VANTS PRO con prioridad competitiva.",
    requisito: "Membresía VANTS PRO",
  },
  {
    code: "CREATOR",
    nombre: "VANTS CREATOR",
    categoria: "creadores",
    rareza: "legendary",
    color: "#dce2ec",
    forma: "diamond",
    icono: "video",
    descripcion: "Creador oficial de contenido y directos en el ecosistema VANTS.",
    requisito: "Membresía VANTS CREATOR",
  },
  {
    code: "SOCIO",
    nombre: "SOCIO VANTS",
    categoria: "honor",
    rareza: "mythic",
    color: "#f5c044",
    forma: "crown",
    icono: "gem",
    descripcion: "Rango mítico de Socio VANTS con voz y voto en el circuito.",
    requisito: "Invitación / Socio VANTS",
  },
];

/** Anti-cheat de cada juego (ids de VANTS Shield). Warzone (Ricochet) no expone servicio detectable. */
const ANTICHEAT_JUEGO: Record<string, { id: string; nombre: string }> = {
  valorant: { id: "vanguard", nombre: "Vanguard" },
  lol: { id: "vanguard", nombre: "Vanguard" },
  cs2: { id: "faceit", nombre: "FACEIT AC" },
  fortnite: { id: "eac", nombre: "Easy Anti-Cheat" },
  fc27: { id: "eaac", nombre: "EA Javelin" },
};

interface GameEntry {
  id: string;
  name: string;
  shortTitle: string;
  subtitle: string;
  accent: string;
  category: Exclude<GameCategory, "todos">;
  platformLabel: string;
  webFallback: string;
  cover: string;
}

const PC_GAMES: GameEntry[] = [
  {
    id: "valorant",
    name: "VALORANT",
    shortTitle: "VALORANT",
    subtitle: "Riot Client · Competitivo 5v5, Premier y copas VANTS",
    accent: "#ff4655",
    category: "fps",
    platformLabel: "RIOT CLIENT",
    webFallback: "https://vants.cc/torneos?juego=valorant",
    cover: "./img/juegos/valorant.jpg",
  },
  {
    id: "cs2",
    name: "Counter-Strike 2",
    shortTitle: "CS2",
    subtitle: "Steam · Integración oficial FACEIT ELO y Ranking VANTS",
    accent: "#f5c044",
    category: "fps",
    platformLabel: "STEAM · FACEIT",
    webFallback: "https://vants.cc/torneos?juego=cs2",
    cover: "./img/juegos/cs2.jpg",
  },
  {
    id: "fortnite",
    name: "Fortnite",
    shortTitle: "Fortnite",
    subtitle: "Epic Games · Copas Battle Royale, Zero Build y Arena",
    accent: "#38bdf8",
    category: "royale",
    platformLabel: "EPIC GAMES",
    webFallback: "https://vants.cc/torneos?juego=fortnite",
    cover: "./img/juegos/fortnite.jpg",
  },
  {
    id: "lol",
    name: "League of Legends",
    shortTitle: "LEAGUE OF LEGENDS",
    subtitle: "Riot Client · Grieta del Invocador y ligas 5v5",
    accent: "#2ee58d",
    category: "moba",
    platformLabel: "RIOT CLIENT",
    webFallback: "https://vants.cc/torneos?juego=lol",
    cover: "./img/juegos/lol.jpg",
  },
  {
    id: "warzone",
    name: "Call of Duty: Warzone",
    shortTitle: "WARZONE",
    subtitle: "PC · Escuadras tácticas y customs privadas VANTS",
    accent: "#dce2ec",
    category: "royale",
    platformLabel: "PC · STEAM",
    webFallback: "https://vants.cc/torneos?juego=warzone",
    cover: "./img/juegos/warzone.jpg",
  },
  {
    id: "fc27",
    name: "EA SPORTS FC 27",
    shortTitle: "EA SPORTS FC 27",
    subtitle: "Circuito VANTS · Copas 1v1 y clubes competitivos",
    accent: "#38bdf8",
    category: "moba",
    platformLabel: "CIRCUITO VANTS",
    webFallback: "https://vants.cc/torneos?juego=fc27",
    cover: "./img/juegos/fc27.jpg",
  },
];

const MOBILE_GAMES: GameEntry[] = [
  {
    id: "freefire",
    name: "Free Fire",
    shortTitle: "FREE FIRE",
    subtitle: "Android · Salas privadas, escuadras 4v4 y torneos VANTS",
    accent: "#ff6b1a",
    category: "royale",
    platformLabel: "ANDROID",
    webFallback: "https://vants.cc/torneos?juego=freefire",
    cover: "./img/juegos/freefire.jpg",
  },
  {
    id: "mlbb",
    name: "Mobile Legends: Bang Bang",
    shortTitle: "MOBILE LEGENDS",
    subtitle: "Android · Circuito competitivo 5v5 LATAM",
    accent: "#38bdf8",
    category: "moba",
    platformLabel: "ANDROID",
    webFallback: "https://vants.cc/torneos?juego=mlbb",
    cover: "./img/juegos/mlbb.jpg",
  },
  {
    id: "wildrift",
    name: "LoL: Wild Rift",
    shortTitle: "WILD RIFT",
    subtitle: "Android · Copas tácticas 5v5 y ranking móvil",
    accent: "#2ee58d",
    category: "moba",
    platformLabel: "ANDROID",
    webFallback: "https://vants.cc/torneos?juego=wildrift",
    cover: "./img/juegos/wildrift.jpg",
  },
  {
    id: "clashroyale",
    name: "Clash Royale",
    shortTitle: "CLASH ROYALE",
    subtitle: "Android · Brackets 1v1 en tiempo real y ligas VANTS",
    accent: "#f5c044",
    category: "moba",
    platformLabel: "ANDROID",
    webFallback: "https://vants.cc/torneos?juego=clashroyale",
    cover: "./img/juegos/clashroyale.jpg",
  },
  {
    id: "valorant",
    name: "VALORANT",
    shortTitle: "VALORANT",
    subtitle: "Circuito VANTS · Brackets, resultados y seguimiento RR",
    accent: "#ff4655",
    category: "fps",
    platformLabel: "CIRCUITO VANTS",
    webFallback: "https://vants.cc/torneos?juego=valorant",
    cover: "./img/juegos/valorant.jpg",
  },
  {
    id: "cs2",
    name: "Counter-Strike 2",
    shortTitle: "CS2",
    subtitle: "FACEIT CS2 · Tabla ELO y partidas de la comunidad",
    accent: "#ff0d2e",
    category: "fps",
    platformLabel: "FACEIT · VANTS",
    webFallback: "https://vants.cc/torneos?juego=cs2",
    cover: "./img/juegos/cs2.jpg",
  },
  {
    id: "fortnite",
    name: "Fortnite",
    shortTitle: "FORTNITE",
    subtitle: "Battle Royale · Torneos abiertos y estadísticas Epic",
    accent: "#38bdf8",
    category: "royale",
    platformLabel: "EPIC · VANTS",
    webFallback: "https://vants.cc/torneos?juego=fortnite",
    cover: "./img/juegos/fortnite.jpg",
  },
  {
    id: "smash",
    name: "Super Smash Bros.",
    shortTitle: "SMASH BROS",
    subtitle: "Comunidad Fighting · Brackets dobles y eventos presenciales",
    accent: "#dce2ec",
    category: "moba",
    platformLabel: "EVENTOS VANTS",
    webFallback: "https://vants.cc/torneos",
    cover: "./img/juegos/smash.jpg",
  },
];

interface NavItem {
  id: TabId;
  label: string;
  icon: ReactNode;
  badge?: string;
  badgeTone?: "live" | "clean" | "default";
}

function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("es-ES");
}

/** Estado de un clip local en la nube y en YouTube, con sus botones. */
function ClipNube({ entrada, fase, onSubir }: { entrada?: NubeEntrada; fase?: string; onSubir: (youtube: boolean) => void }) {
  const parar = (e: { stopPropagation: () => void }) => e.stopPropagation();
  if (fase === "subiendo" || fase === "youtube") {
    return <div className="clips-nube" onClick={parar}><span className="clips-nube-estado">{fase === "subiendo" ? "Subiendo a la nube…" : "Publicando en YouTube…"}</span></div>;
  }
  if (entrada?.youtube) {
    return (
      <div className="clips-nube" onClick={parar}>
        <span className="clips-nube-estado ok">☁ En la nube</span>
        <button type="button" className="clips-nube-btn yt on" onClick={() => openInApp(entrada.youtube!)}>▶ Ver en YouTube</button>
      </div>
    );
  }
  if (entrada?.id) {
    return (
      <div className="clips-nube" onClick={parar}>
        <span className="clips-nube-estado ok">☁ En la nube</span>
        <button type="button" className="clips-nube-btn yt" title="Publicar en YouTube (usa créditos VANTS)" onClick={() => onSubir(true)}>▶ YouTube</button>
      </div>
    );
  }
  return (
    <div className="clips-nube" onClick={parar}>
      <button type="button" className="clips-nube-btn" title="Subir a clips.vants.cc" onClick={() => onSubir(false)}>☁ Subir</button>
      <button type="button" className="clips-nube-btn yt" title="Subir y publicar en YouTube (usa créditos VANTS)" onClick={() => onSubir(true)}>▶ YouTube</button>
    </div>
  );
}

export function App() {
  const desktop = useMemo(() => getDesktopBridge(), []);
  const isPc = Boolean(desktop);

  const [tab, setTab] = useState<TabId>("inicio");
  const [heroIdx, setHeroIdx] = useState(0);
  const [maximized, setMaximized] = useState(false);
  const [appVersion, setAppVersion] = useState("1.5.0");
  const [launcherCfg, setLauncherCfg] = useState<{
    minimizeToTray: boolean;
    startWithWindows: boolean;
    protocolRegistered: boolean;
    lastKnownGoodVersion: string | null;
    launches: number;
  } | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  // Build de Microsoft Store (AppX/MSIX): no busca actualizaciones por su cuenta, las da la Store.
  const [isStoreBuild, setIsStoreBuild] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [directos, setDirectos] = useState<DirectoItem[]>([]);
  const [jugadores, setJugadores] = useState<JugadorItem[]>([]);
  const [equipos, setEquipos] = useState<EquipoFaceitItem[]>([]);
  const [clipsComunidad, setClipsComunidad] = useState<ClipComunidadItem[]>([]);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);

  // Exclusivo PC: clips locales y VANTS Shield
  const [localClips, setLocalClips] = useState<LocalClipItem[]>([]);
  const [localFolders, setLocalFolders] = useState<string[]>([]);
  const [scanningClips, setScanningClips] = useState(false);
  const [shieldReport, setShieldReport] = useState<ShieldReport | null>(null);
  const [checkingShield, setCheckingShield] = useState(false);

  // Filtros interactivos
  const [gameCat, setGameCat] = useState<GameCategory>("todos");
  const [refreshingGames, setRefreshingGames] = useState(false);
  const [searchRank, setSearchRank] = useState("");
  const [rankView, setRankView] = useState<"jugadores" | "equipos">("jugadores");
  const [clipFilter, setClipFilter] = useState("todos");
  const [clipsTab, setClipsTab] = useState<ClipsPcTab>("mis");
  const [clipQuery, setClipQuery] = useState("");
  const [clipSort, setClipSort] = useState<"recientes" | "antiguos">("recientes");
  const [featOffset, setFeatOffset] = useState(0);
  const [clipFavs, setClipFavs] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("vants.clipFavs");
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  });
  const [streamFilter, setStreamFilter] = useState<"todos" | "vivo" | "twitch" | "kick">("todos");
  const [searchStreams, setSearchStreams] = useState("");
  const [badgeFilter, setBadgeFilter] = useState<"todas" | "mias">("todas");

  // Sesión VANTS Identity, perfil, banner e insignias
  const [session, setSession] = useState<AuthSession | null>(() => getSavedSession());
  const [myPid, setMyPid] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [insigniasCat, setInsigniasCat] = useState<InsigniaCatalogItem[]>([]);
  const [misInsignias, setMisInsignias] = useState<string[]>(["MEMBER"]);
  const [perfilActivo, setPerfilActivo] = useState<PerfilPublicoData | null>(null);
  const [insignia3d, setInsignia3d] = useState<string | null>(null);

  // Nube (clips.vants.cc), YouTube y voz «saca clip»
  const [nubeMap, setNubeMap] = useState<Record<string, NubeEntrada>>({});
  const [nubeFase, setNubeFase] = useState<Record<string, string>>({});
  const [vozActiva, setVozActiva] = useState(false);
  const [subidaAuto, setSubidaAuto] = useState(false);

  // FACEIT-style desktop shell state: Torneos, LFG, juego activo, historial y pantalla de login
  const [torneos, setTorneos] = useState<TorneoDesktopItem[]>([]);
  const [lfgListings, setLfgListings] = useState<LfgDesktopItem[]>([]);
  const [activeGame, setActiveGame] = useState<"cs2" | "valorant" | "fortnite" | "lol" | "warzone">("cs2");
  const [tabHistory, setTabHistory] = useState<TabId[]>([]);
  const [showLoginGate, setShowLoginGate] = useState<boolean>(() => {
    if (getSavedSession()) return false;
    try {
      return sessionStorage.getItem("vants_guest_ok") !== "1";
    } catch {
      return true;
    }
  });
  // Check-in de VANTS Shield: torneo para el que el jugador activó el heartbeat (no se guarda entre arranques).
  const [torneoShield, setTorneoShield] = useState<{ slug: string; nombre: string } | null>(null);
  const [torneoShieldSel, setTorneoShieldSel] = useState("");
  // Términos y Privacidad de vants.cc: se aceptan una vez por versión y equipo, antes del login.
  const [legalOk, setLegalOk] = useState<boolean>(() => {
    try {
      return legalAceptado(localStorage);
    } catch {
      return false;
    }
  });

  const navigateTab = (next: TabId) => {
    setTab((prev) => {
      if (prev !== next) setTabHistory((h) => [...h.slice(-14), prev]);
      return next;
    });
  };

  const navigateBack = () => {
    setTabHistory((h) => {
      if (h.length === 0) return h;
      const last = h[h.length - 1];
      setTab(last);
      return h.slice(0, -1);
    });
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  };

  const refreshData = async () => {
    setLoading(true);
    const [d, j, e, c, ins, tr, lfg] = await Promise.all([
      fetchDirectos(),
      fetchJugadores(),
      fetchEquiposFaceit(),
      fetchClipsComunidad(),
      fetchInsignias(),
      fetchTorneos(),
      fetchLfgListings(),
    ]);
    setDirectos(d.directos);
    setJugadores(j.jugadores);
    setEquipos(e.equipos);
    setClipsComunidad(c.clips);
    setInsigniasCat(ins.catalogo);
    setTorneos(tr.torneos);
    setLfgListings(lfg.listings);
    setOffline(d.offline && j.offline);
    setLoading(false);
  };

  const cargarPerfilPorPid = async (pid: string) => {
    const p = await fetchPerfilPublico(pid);
    if (p) {
      setPerfilActivo(p);
      if (p.insignias?.length) setMisInsignias(p.insignias);
    }
  };

  const volverAMiPerfil = async () => {
    if (myPid) {
      await cargarPerfilPorPid(myPid);
    } else {
      setPerfilActivo(null);
      setMisInsignias(["MEMBER"]);
    }
  };

  const handleSendOtp = async () => {
    if (!otpEmail.trim()) {
      showToast("Introduce tu correo electrónico.");
      return;
    }
    setAuthBusy(true);
    const r = await startEmailOtp(otpEmail);
    setAuthBusy(false);
    if (r.ok) {
      setOtpSent(true);
      showToast("Código de 6 dígitos enviado a tu correo.");
    } else {
      showToast("No se pudo enviar el código (" + (r.error || "verifica tu correo") + ").");
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) return;
    setAuthBusy(true);
    const r = await verifyEmailOtp(otpEmail, otpCode);
    setAuthBusy(false);
    if (r.ok && r.session) {
      setSession(r.session);
      setOtpSent(false);
      setOtpCode("");
      showToast(`Bienvenido a VANTS, ${r.session.user.name}`);
      const mias = await fetchMisInsignias(r.session.token);
      if (mias) {
        setMisInsignias(mias.conseguidas);
        setMyPid(mias.pid);
        if (mias.pid) await cargarPerfilPorPid(mias.pid);
      }
    } else {
      showToast("Código inválido o expirado.");
    }
  };

  const handleLogout = () => {
    saveSession(null);
    setSession(null);
    setMyPid(null);
    setPerfilActivo(null);
    setMisInsignias(["MEMBER"]);
    showToast("Sesión cerrada correctamente.");
  };

  // El token solo se comparte con el proceso principal para subir clips (en memoria, nunca en disco).
  useEffect(() => {
    void desktop?.nubeSesion?.(session?.token ?? null);
  }, [desktop, session?.token]);

  useEffect(() => {
    if (!desktop) return;
    const recargar = () => void desktop.nubeRegistro?.().then((r) => setNubeMap(r || {})).catch(() => {});
    recargar();
    void window.banterDesktop?.clipperPrefs?.().then((p) => { setVozActiva(!!p.vozActiva); setSubidaAuto(!!p.subidaAuto); }).catch(() => {});
    const offNube = desktop.onNubeEvento?.((e) => {
      setNubeFase((f) => ({ ...f, [e.ruta]: e.fase }));
      if (e.fase === "en_nube") showToast("☁ Clip subido a clips.vants.cc");
      if (e.fase === "en_youtube") showToast("▶ Clip publicado en YouTube");
      if (e.fase === "error") showToast(`No se pudo subir el clip (${ERRORES_NUBE[e.error || ""] || e.error || "error"}).`);
      if (e.fase !== "subiendo" && e.fase !== "youtube") recargar();
    });
    const offVoz = desktop.onVozEvento?.((e) => {
      showToast(e.ok ? `🎙 «${e.texto}» · clip guardado` : e.error === "clipper_sin_replay" ? "🎙 Te oí, pero el Instant Replay del Clipper no está activo." : "🎙 No se pudo pedir el clip.");
    });
    const offVozEstado = desktop.onVozEstado?.((e) => setVozActiva(!!e.activo));
    return () => { offNube?.(); offVoz?.(); offVozEstado?.(); };
  }, [desktop]);

  const subirClipLocal = async (ruta: string, youtube: boolean) => {
    if (!desktop?.nubeSubir) return null;
    if (!session) {
      showToast("Inicia sesión en Perfil para subir tus clips.");
      setTab("perfil");
      return null;
    }
    const r = await desktop.nubeSubir({ ruta, youtube });
    if (!r.ok && (r.error === "en_curso" || r.error === "sin_sesion")) showToast(`No se pudo subir el clip (${ERRORES_NUBE[r.error]}).`);
    return r;
  };

  const scanLocalClips = async () => {
    if (!desktop) return;
    setScanningClips(true);
    try {
      const res = await desktop.scanCortexClips();
      setLocalClips(res.clips || []);
      setLocalFolders(res.folders || []);
    } catch {
      showToast("No se pudieron leer las carpetas de clips locales.");
    } finally {
      setScanningClips(false);
    }
  };

  const runShield = async () => {
    if (!desktop || !desktop.runShieldCheck) return;
    setCheckingShield(true);
    try {
      const report = await desktop.runShieldCheck();
      setShieldReport(report);
      showToast(
        report.status === "clean"
          ? `VANTS Shield verificado · ${report.code}`
          : "VANTS Shield: cierra las herramientas marcadas antes de competir.",
      );
    } catch {
      showToast("Error al ejecutar VANTS Shield.");
    } finally {
      setCheckingShield(false);
    }
  };

  const contextoIA = async () => {
    const st = await window.banterDesktop?.clipperStatus?.().catch(() => null);
    const xp = perfilActivo?.xp ?? 0;
    return contextoLauncher({
      tab: NOMBRE_TAB[tab],
      sesion: !!session,
      rango: session ? rangoDeXp(xp).actual.nombre : null,
      xp: session ? xp : null,
      clipsLocales: localClips.length,
      clipperActivo: !!st?.puente?.instantReplay.activo,
      vozActiva,
      subidaAuto,
      shield: shieldReport ? (shieldReport.status === "clean" ? "limpio" : "con alertas") : null,
    });
  };

  /** Órdenes de VANTS IA ejecutadas dentro del launcher. */
  const ejecutarOrdenIA = async (o: OrdenIA): Promise<string> => {
    const pc = window.banterDesktop;
    switch (o.accion) {
      case "tab":
        setTab(o.tab);
        return `Hecho, te llevo a ${NOMBRE_TAB[o.tab]}.`;
      case "juego": {
        if (!desktop) return "Abrir juegos solo funciona en VANTS PC.";
        const r = await desktop.launchGame(o.id);
        return r.ok ? `Abriendo ${o.nombre}. ¡Suerte en la partida!` : `No pude abrir ${o.nombre}: ¿está instalado en este PC?`;
      }
      case "clip": {
        if (!pc?.clipperOrden) return "Los clips instantáneos funcionan en VANTS PC con VANTS Clipper.";
        const r = await pc.clipperOrden("guardar_replay");
        return r.ok ? "Clip pedido al Instant Replay: aparecerá en Clips PC en un segundo." : "El Instant Replay no está en marcha. Actívalo en Clips PC y vuelve a pedírmelo.";
      }
      case "subir": {
        if (!desktop?.nubeSubir) return "La subida de clips funciona en VANTS PC.";
        if (!session) return "Inicia sesión en Perfil y te subo el clip.";
        const ultimo = [...localClips].sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
        if (!ultimo) return "Aún no encuentro clips en tu PC. Graba uno con «saca clip» o con F8.";
        const r = await desktop.nubeSubir({ ruta: ultimo.path, youtube: o.youtube });
        if (!r.ok) return `No pude subir «${ultimo.name}» (${ERRORES_NUBE[r.error || ""] || r.error || "error"}).`;
        return o.youtube && r.youtube ? `Publicado en YouTube: ${r.youtube}` : `«${ultimo.name}» ya está en la nube: ${r.video}`;
      }
      case "shield":
        if (!desktop?.runShieldCheck) return "VANTS Shield funciona en VANTS PC.";
        setTab("shield");
        await runShield();
        return "Verificación de VANTS Shield hecha: tienes el resultado en la consola.";
      case "voz": {
        if (!pc?.clipperPrefs) return "El comando de voz funciona en VANTS PC (Windows).";
        const p = await pc.clipperPrefs({ vozActiva: o.activar });
        setVozActiva(!!p.vozActiva);
        return o.activar ? "Voz activada: di «saca clip» durante la partida." : "Voz desactivada.";
      }
      case "escanear":
        if (!desktop) return "El detector de clips funciona en VANTS PC.";
        await scanLocalClips();
        return "He vuelto a buscar tus clips: los tienes en Clips PC.";
    }
  };

  const copyShieldProof = async () => {
    if (!shieldReport) return;
    const acNames = shieldReport.activeAntiCheats.map((a) => a.name).join(", ") || "Ninguno activo aún";
    const text = [
      `[VANTS Shield · ${shieldReport.status === "clean" ? "LIMPIO" : "ALERTA"}]`,
      `Código: ${shieldReport.code}`,
      `Fecha UTC: ${shieldReport.checkedAt}`,
      `Versión: VANTS PC v${shieldReport.appVersion}`,
      `Anti-Cheats detectados: ${acNames}`,
    ].join(" | ");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Comprobante SHA-256 copiado al portapapeles.");
    } catch {
      showToast("No se pudo copiar al portapapeles.");
    }
  };

  useEffect(() => {
    void refreshData();
    if (session?.token) {
      fetchMisInsignias(session.token)
        .then((m) => {
          if (m) {
            setMisInsignias(m.conseguidas);
            setMyPid(m.pid);
            if (m.pid) void cargarPerfilPorPid(m.pid);
          }
        })
        .catch(() => {});
    }
    if (desktop) {
      void scanLocalClips();
      void runShield();
      desktop
        .getAppVersion()
        .then((r) => {
          setAppVersion(r.version);
          setIsStoreBuild(r.store === true);
        })
        .catch(() => {});
      desktop
        .launcherState?.()
        .then((st) =>
          setLauncherCfg({
            minimizeToTray: Boolean(st.minimizeToTray),
            startWithWindows: Boolean(st.startWithWindows),
            protocolRegistered: Boolean(st.protocolRegistered),
            lastKnownGoodVersion: st.lastKnownGoodVersion || null,
            launches: Number(st.launches || 0),
          }),
        )
        .catch(() => {});
      desktop
        .isMaximized()
        .then((r) => setMaximized(Boolean(r.maximized)))
        .catch(() => {});
      const offWin = desktop.onWindowState?.((s) => setMaximized(Boolean(s.maximized)));
      const offUpd = desktop.onUpdateStatus?.((u) => {
        if (u.state === "downloading") setUpdateMsg(`Descargando v${u.version || ""} (${u.percent ?? 0}%)`);
        else if (u.state === "downloaded") setUpdateMsg(`Instalar v${u.version || ""}`);
        else if (u.state === "available") setUpdateMsg(`Nueva v${u.version || ""}`);
      });
      const offDeep = desktop.onDeepLink?.((action) => {
        if (action && action.kind === "tab" && action.tab && action.tab in NOMBRE_TAB) {
          setTab(action.tab as TabId);
        }
      });
      return () => {
        offWin?.();
        offUpd?.();
        offDeep?.();
      };
    }
    return undefined;
  }, [desktop]);

  // Puente VANTS Sentinel AI: heartbeat firmado HMAC cada 30s SOLO durante el check-in de un torneo
  // (EULA §04 y Privacidad §05). Sin sesión o sin torneo activo no se envía nada.
  useEffect(() => {
    if (!desktop || !desktop.startShieldHeartbeat) return undefined;
    if (!session?.token || !torneoShield) {
      void desktop.stopShieldHeartbeat?.();
      if (!session?.token && torneoShield) setTorneoShield(null); // cerrar sesión termina el check-in
      return undefined;
    }
    const offHb = desktop.onShieldHeartbeat?.((state) => {
      if (state.shieldReport) setShieldReport(state.shieldReport);
    });
    void desktop
      .startShieldHeartbeat({
        accessToken: session.token,
        torneoId: torneoShield.slug,
        nick: session.user?.name,
      })
      .then((r) => {
        if (!r.ok) {
          setTorneoShield(null);
          showToast(`No se pudo activar VANTS Shield (${r.error || "error"}).`);
        }
      });
    return () => {
      offHb?.();
      void desktop.stopShieldHeartbeat?.();
    };
  }, [desktop, session?.token, session?.user?.name, torneoShield]);

  // El check-in termina solo cuando el torneo deja de estar abierto o en juego.
  useEffect(() => {
    if (!torneoShield) return;
    const t = torneos.find((x) => x.slug === torneoShield.slug);
    if (t && t.estado !== "upcoming" && t.estado !== "ongoing") {
      setTorneoShield(null);
      showToast(`Torneo ${t.nombre} finalizado: VANTS Shield desactivado.`);
    }
  }, [torneos, torneoShield]);

  // Auto-rotación suave del Hero Banner (pausable al cambiar de pestaña)
  useEffect(() => {
    if (tab !== "inicio") return undefined;
    const t = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % 4);
    }, 6500);
    return () => window.clearInterval(t);
  }, [tab]);

  const vivos = useMemo(() => directos.filter((d) => d.en_vivo), [directos]);
  const activeGames = isPc ? PC_GAMES : MOBILE_GAMES;

  const filteredGames = useMemo(() => {
    return activeGames.filter((g) => gameCat === "todos" || g.category === gameCat);
  }, [activeGames, gameCat]);

  const filteredJugadores = useMemo(() => {
    const q = searchRank.trim().toLowerCase();
    if (!q) return jugadores.slice(0, 50);
    return jugadores.filter((j) => j.nick.toLowerCase().includes(q)).slice(0, 50);
  }, [jugadores, searchRank]);

  const filteredDirectos = useMemo(() => {
    return directos.filter((d) => {
      if (streamFilter === "vivo") return d.en_vivo;
      if (streamFilter === "twitch") return d.plataforma.toLowerCase() === "twitch";
      if (streamFilter === "kick") return d.plataforma.toLowerCase() === "kick";
      return true;
    }).filter((d) => {
      const q = searchStreams.trim().toLowerCase();
      if (!q) return true;
      return (
        d.nombre.toLowerCase().includes(q) ||
        d.canal.toLowerCase().includes(q) ||
        (d.juego || "").toLowerCase().includes(q) ||
        (d.titulo || "").toLowerCase().includes(q)
      );
    });
  }, [directos, streamFilter, searchStreams]);

  const topVivos = useMemo(
    () => [...vivos].sort((a, b) => (b.espectadores || 0) - (a.espectadores || 0)).slice(0, 3),
    [vivos],
  );

  const destacadoDirecto = useMemo(
    () => filteredDirectos.find((d) => d.en_vivo) || null,
    [filteredDirectos],
  );

  const restoDirectos = useMemo(
    () => filteredDirectos.filter((d) => d !== destacadoDirecto),
    [filteredDirectos, destacadoDirecto],
  );

  const yoRanking = useMemo(() => {
    if (!perfilActivo) return null;
    const idx = jugadores.findIndex((j) => j.pid === perfilActivo.pid);
    if (idx === -1) return null;
    return { j: jugadores[idx], pos: idx + 1 };
  }, [jugadores, perfilActivo]);

  const filteredClips = useMemo(() => {
    if (clipFilter === "todos") return clipsComunidad;
    return clipsComunidad.filter((c) => c.juego.toLowerCase() === clipFilter);
  }, [clipsComunidad, clipFilter]);

  const catalogBadges = insigniasCat.length ? insigniasCat : DEFAULT_INSIGNIAS;
  const visibleBadges = useMemo(() => {
    if (badgeFilter === "mias") {
      return catalogBadges.filter((b) => misInsignias.includes(b.code));
    }
    return catalogBadges;
  }, [catalogBadges, badgeFilter, misInsignias]);

  const toggleClipFav = (id: string) => {
    setClipFavs((curr) => {
      const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
      try {
        window.localStorage.setItem("vants.clipFavs", JSON.stringify(next));
      } catch {
        /* almacenamiento no disponible */
      }
      return next;
    });
  };

  const miniaturas = useMiniaturasClips(localClips, desktop);

  const localClipViews = useMemo<ClipView[]>(
    () =>
      localClips.map((c) => ({
        id: `local:${c.path}`,
        title: c.name.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " "),
        game: c.game,
        gameKey: clipGameKey(c.game),
        author: `${c.sizeMb} MB`,
        when: timeAgoEs(c.mtimeMs),
        ts: c.mtimeMs,
        thumb: miniaturas[claveMiniatura(c)] || null,
        source: "local" as const,
        path: c.path,
        badge: c.origen === "clipper" ? "CLIPPER" : "LOCAL",
        onPlay: () => void desktop?.openClipFile(c.path),
      })),
    [localClips, desktop, miniaturas],
  );

  const communityClipViews = useMemo<ClipView[]>(
    () =>
      clipsComunidad.map((c) => {
        const ts = c.creado ? Date.parse(c.creado) : 0;
        return {
          id: `com:${c.id}`,
          title: c.titulo,
          game: c.juego,
          gameKey: clipGameKey(c.juego),
          author: c.autor || "Competidor VANTS",
          when: ts ? timeAgoEs(ts) : "Comunidad",
          ts: ts || 0,
          thumb: c.miniatura,
          source: "comunidad" as const,
          badge: (c.plataforma || "").toUpperCase(),
          onPlay: () => openUrl(c.url),
        };
      }),
    [clipsComunidad],
  );

  const allClipViews = useMemo(() => [...localClipViews, ...communityClipViews], [localClipViews, communityClipViews]);
  const featuredClipViews = communityClipViews.length ? communityClipViews : localClipViews;

  const clipsPcList = useMemo(() => {
    let base: ClipView[];
    if (clipsTab === "mis") base = localClipViews;
    else if (clipsTab === "comunidad") base = communityClipViews;
    else if (clipsTab === "destacados") base = featuredClipViews.slice(0, 12);
    else base = allClipViews.filter((c) => clipFavs.includes(c.id));
    const q = clipQuery.trim().toLowerCase();
    const filtered = base.filter(
      (c) =>
        (clipFilter === "todos" || c.gameKey === clipFilter) &&
        (!q || c.title.toLowerCase().includes(q) || c.game.toLowerCase().includes(q) || c.author.toLowerCase().includes(q)),
    );
    return [...filtered].sort((a, b) => (clipSort === "recientes" ? b.ts - a.ts : a.ts - b.ts));
  }, [clipsTab, localClipViews, communityClipViews, featuredClipViews, allClipViews, clipFavs, clipQuery, clipFilter, clipSort]);

  const handleRecordClip = () => {
    showToast("Graba con Win+Alt+R (Xbox Game Bar) o Razer Cortex · VANTS detecta tu clip automáticamente.");
    void scanLocalClips();
  };

  // Siempre la imagen real del clip; mientras se extrae el fotograma, un marco de carga.
  const renderClipThumb = (c: ClipView) =>
    c.thumb ? (
      <img src={c.thumb} alt={c.title} className="clips-thumb-img" loading="lazy" />
    ) : (
      <div className={`clips-thumb-fallback ${c.source === "local" ? "cargando" : ""}`}>
        <IconFilm size={26} />
        {c.source === "local" && <span>Generando miniatura…</span>}
      </div>
    );

  // Pago de planes: Stripe se abre en una ventana del launcher (sin salir al navegador).
  const [pagando, setPagando] = useState<string | null>(null);
  const pagarPlan = async (plan: PlanCard, period: "mo" | "yr" | "one_time") => {
    if (!session?.token) {
      showToast("Inicia sesión con VANTS Identity para activar un plan.");
      setTab("perfil");
      return;
    }
    setPagando(plan.id + period);
    const r = await iniciarCheckout(session.token, plan.id, period === "one_time" ? undefined : period);
    setPagando(null);
    if (r.ok && r.url) {
      openInApp(r.url);
      showToast("Pago seguro de Stripe abierto en el launcher. Tu plan se activa al confirmar.");
    } else showToast("No se pudo abrir el pago (" + (r.error || "error") + ").");
  };

  // Directos: se ven dentro del launcher (reproductor + chat); en el navegador, en su web.
  const verDirecto = (d: DirectoItem) => {
    if (desktop?.verDirecto) {
      void desktop.verDirecto(d.plataforma, d.canal, d.nombre).then((r) => {
        if (!r.ok) openUrl(d.url);
      });
    } else openUrl(d.url);
  };

  const handleRefreshGames = () => {
    if (refreshingGames) return;
    setRefreshingGames(true);
    window.setTimeout(() => {
      setRefreshingGames(false);
      showToast(`Juegos actualizados · ${PC_GAMES.length} disponibles`);
    }, 900);
  };

  const handleLaunchGame = async (game: GameEntry) => {
    if (!desktop) {
      openInApp(game.webFallback);
      return;
    }
    const res = await desktop.launchGame(game.id);
    if (res.ok) {
      showToast(`Iniciando ${game.name}…`);
    } else {
      showToast(`${game.platformLabel} no detectado · Abriendo torneos de ${game.name}.`);
      openInApp(game.webFallback);
    }
  };

  // Diapositivas del Hero Showcase (Diapositiva 0 = Diseño exacto VANTS PC / Móvil)
  const heroSlides = [
    {
      prefix: "V",
      titleRest: isPc ? "ANTS PC" : "ANTS MÓVIL",
      words: ["JUEGA", "COMPITE", "CONECTA"],
      sub: "La plataforma definitiva para la comunidad VANTS",
      cta: "Explorar Torneos ↗",
      bg: "./img/ui/hero-vants.jpg",
      onClick: () => openInApp("https://vants.cc/torneos"),
    },
    {
      prefix: "V",
      titleRest: "ANTS OPEN 2026",
      words: ["VALORANT", "CS2", "FORTNITE"],
      sub: "Inscripciones abiertas para escuadras y copas individuales en LATAM",
      cta: isPc ? "Abrir Biblioteca ↗" : "Ver Disciplinas ↗",
      bg: "./img/juegos/valorant.jpg",
      onClick: () => setTab("juegos"),
    },
    {
      prefix: "D",
      titleRest: "IRECTOS & CLIPS",
      words: ["TWITCH", "KICK", "HIGHLIGHTS"],
      sub: "Transmisiones verificadas en vivo y las mejores jugadas de la comunidad",
      cta: "Ver Directos ↗",
      bg: "./img/juegos/cs2.jpg",
      onClick: () => setTab("directos"),
    },
    {
      prefix: "P",
      titleRest: "ERFIL & INSIGNIAS",
      words: ["FACEIT", "RIOT ID", "EPIC GAMES"],
      sub: "Sincroniza tus cuentas competitivas y desbloquea emblemas 3D oficiales",
      cta: "Ir a Mi Perfil ↗",
      bg: "./img/juegos/fortnite.jpg",
      onClick: () => setTab("perfil"),
    },
  ];

  const activeSlide = heroSlides[heroIdx] || heroSlides[0];

  // Métricas dinámicas reales para las 4 tarjetas KPI con Sparklines
  const totalCircuitoXp = useMemo(() => {
    const sum = jugadores.reduce((acc, j) => acc + (Number(j.xp) || 0), 0);
    return sum > 0 ? sum : 4850;
  }, [jugadores]);

  const myRankIndex = useMemo(() => {
    if (!myPid) return -1;
    return jugadores.findIndex((j) => j.pid === myPid);
  }, [jugadores, myPid]);

  const topPlayer = jugadores[0];
  const secondPlayer = jugadores[1];
  const latestClip = clipsComunidad[0];

  // Feed de Actividad Reciente alimentado con datos reales de VANTS
  const activityFeed = useMemo(
    () => [
      {
        id: "act-1",
        icon: <IconTrophy size={18} style={{ color: "#f5c044" }} />,
        title: "Líder actual del Ranking VANTS",
        sub: topPlayer
          ? `🔥 ${topPlayer.nick} encabeza con ${topPlayer.xp.toLocaleString("es-ES")} XP`
          : "🔥 Leyenda VANTS · Clasificación activa",
        time: "En vivo",
        action: () => setTab("ranking"),
      },
      {
        id: "act-2",
        icon: <IconUserPlus size={18} style={{ color: "#2ee58d" }} />,
        title: "Competidor destacado en comunidad",
        sub: secondPlayer
          ? `${secondPlayer.nick} compite en el circuito VANTS`
          : "Nuevos competidores vinculados a FACEIT & Riot",
        time: "Reciente",
        action: () => setTab("ranking"),
      },
      {
        id: "act-3",
        icon: <IconClapper size={18} style={{ color: "#8ea1ff" }} />,
        title: "Nuevo clip destacado",
        sub: latestClip
          ? `${latestClip.titulo} · ${latestClip.juego.toUpperCase()}`
          : "Jugadas épicas en VALORANT y CS2",
        time: "Destacado",
        action: () => setTab("clips"),
      },
      {
        id: "act-4",
        icon: <img src="./brand/vants-mark.png" alt="" style={{ width: 20, height: 20, objectFit: "contain" }} />,
        title: "Temporada competitiva activa",
        sub: "PASE S4 – Torneos Semanales Abiertos",
        time: "Abierto",
        action: () => setTab("planes"),
      },
    ],
    [topPlayer, secondPlayer, latestClip],
  );

  // Rail lateral con los iconos de color exactos al diseño VANTS PC
  const navItems: NavItem[] = [
    {
      id: "inicio",
      label: "Inicio",
      icon: <IconHome size={18} style={{ color: tab === "inicio" ? "#fff" : "#f43f5e" }} />,
    },
    {
      id: "juegos",
      label: isPc ? "Biblioteca" : "Torneos",
      icon: <IconGamepad size={18} style={{ color: "#818cf8" }} />,
    },
    {
      id: "clips",
      label: isPc ? "Clips PC" : "Clips",
      icon: <IconClapper size={18} style={{ color: "#93c5fd" }} />,
      badge: isPc ? String(localClips.length || clipsComunidad.length || 0) : String(clipsComunidad.length || 0),
    },
    {
      id: "directos",
      label: "Directos",
      icon: <IconLiveDot size={17} />,
      badge: vivos.length ? String(vivos.length) : undefined,
      badgeTone: "live",
    },
    {
      id: "ranking",
      label: "Ranking",
      icon: <IconTrophy size={18} style={{ color: "#f5c044" }} />,
    },
    {
      id: "perfil",
      label: session ? session.user.name.slice(0, 14) : "Perfil / Entrar",
      icon: <IconUser size={18} style={{ color: "#fb7185" }} />,
    },
    {
      id: "planes",
      label: "Planes",
      icon: <IconStar size={18} style={{ color: "#f5c044" }} />,
    },
    {
      id: "ia",
      label: "VANTS IA",
      icon: <IconBolt size={18} style={{ color: "#a78bfa" }} />,
      badge: "IA",
    },
    ...(isPc
      ? [
          {
            id: "shield" as TabId,
            label: "VANTS Shield",
            icon: <IconShield size={18} style={{ color: "#60a5fa" }} />,
            badge: shieldReport ? (shieldReport.status === "clean" ? "OK" : "!") : "OK",
            badgeTone: (shieldReport?.status === "flagged" ? "live" : "clean") as "live" | "clean",
          },
        ]
      : []),
  ];

  const mobileBottomNav: Array<{ id: TabId; label: string; icon: ReactNode }> = [
    { id: "inicio", label: "Inicio", icon: <IconHome size={19} /> },
    { id: "juegos", label: "Torneos", icon: <IconGamepad size={19} /> },
    { id: "directos", label: "En Vivo", icon: <IconBroadcast size={19} /> },
    { id: "ranking", label: "Ranking", icon: <IconTrophy size={19} /> },
    { id: "perfil", label: session ? "Perfil" : "Entrar", icon: <IconUser size={19} /> },
  ];

  const currentXp = perfilActivo?.xp ?? 0;
  const viewingOtherPlayer = Boolean(perfilActivo && (!myPid || perfilActivo.pid !== myPid));

  const activeGameMeta = {
    cs2: { label: "CS2", name: "Counter-Strike 2" },
    valorant: { label: "VAL", name: "VALORANT" },
    fortnite: { label: "FN", name: "Fortnite" },
    lol: { label: "LOL", name: "League of Legends" },
    warzone: { label: "WZ", name: "Warzone" },
  }[activeGame];

  const cycleActiveGame = () => {
    const order: Array<"cs2" | "valorant" | "fortnite" | "lol" | "warzone"> = ["cs2", "valorant", "fortnite", "lol", "warzone"];
    const next = order[(order.indexOf(activeGame) + 1) % order.length];
    setActiveGame(next);
  };

  const openTorneosCount = torneos.filter((t) => t.estado === "upcoming" || t.estado === "ongoing").length;
  const rangoActual = rangoDeXp(currentXp);

  return (
    <div className="vants-shell">
      {/* ── Pantalla de acceso estilo cliente competitivo (opcional / saltable) ── */}
      {!legalOk && (
        <LegalConsent
          onAceptar={() => {
            try { registrarAceptacion(localStorage); } catch { /* ignorar */ }
            setLegalOk(true);
          }}
          onSalir={isPc ? () => void desktop?.quitApp?.() : undefined}
        />
      )}

      {legalOk && showLoginGate && !session && (
        <LoginGate
          onSuccess={(sess) => {
            setSession(sess);
            setShowLoginGate(false);
            showToast(`Bienvenido a VANTS, ${sess.user.name}`);
            void fetchMisInsignias(sess.token).then((mias) => {
              if (mias) {
                setMisInsignias(mias.conseguidas);
                setMyPid(mias.pid);
                if (mias.pid) void cargarPerfilPorPid(mias.pid);
              }
            });
          }}
          onContinueGuest={() => {
            try { sessionStorage.setItem("vants_guest_ok", "1"); } catch { /* ignorar */ }
            setShowLoginGate(false);
          }}
          onCloseWindow={isPc ? () => void desktop?.close() : undefined}
        />
      )}

      {/* ── Barra Superior Minimalista estilo FACEIT Desktop (36px) ── */}
      <header className="fc-titlebar" data-testid="vants-titlebar">
        <div className="fc-tb-left">
          <button
            type="button"
            className="fc-tb-btn"
            title="Atrás"
            disabled={tabHistory.length === 0}
            style={{ opacity: tabHistory.length === 0 ? 0.35 : 1 }}
            onClick={navigateBack}
          >
            <IconChevronLeft size={14} />
          </button>
          <button type="button" className="fc-tb-btn" title="Sincronizar datos" onClick={() => void refreshData()}>
            <IconRefresh size={13} />
          </button>
        </div>

        <div className="fc-tb-center">
          <strong style={{ cursor: "pointer" }} onClick={() => navigateTab("inicio")}>VANTS</strong>
          <span>v{appVersion || "1.5.0"}</span>
        </div>

        <div className="fc-tb-right">
          {updateMsg && (
            <button type="button" className="fc-tb-update" onClick={() => void desktop?.installUpdate()}>
              {updateMsg}
            </button>
          )}
          {isPc && (
            <>
              <button type="button" className="fc-tb-btn" title="Minimizar" onClick={() => void desktop?.minimize()}>
                <IconWinMin />
              </button>
              <button
                type="button"
                className="fc-tb-btn"
                title={maximized ? "Restaurar" : "Maximizar"}
                onClick={() => void desktop?.toggleMaximize()}
              >
                <IconWinMax maximized={maximized} />
              </button>
              <button type="button" className="fc-tb-btn close" title="Cerrar" onClick={() => void desktop?.close()}>
                <IconWinClose />
              </button>
            </>
          )}
        </div>
      </header>

      {/* ── Franja Rápida Complementaria Móvil ── */}
      <div className="vants-mobile-strip" aria-label="Accesos rápidos de VANTS Móvil">
        <button type="button" className={`mobile-chip ${tab === "torneos" ? "active" : ""}`} onClick={() => navigateTab("torneos")}>
          <IconTrophy size={14} />
          <span>Torneos ({openTorneosCount})</span>
        </button>
        <button type="button" className={`mobile-chip ${tab === "lfg" ? "active" : ""}`} onClick={() => navigateTab("lfg")}>
          <IconUsers size={14} />
          <span>Scrims &amp; LFG</span>
        </button>
        <button type="button" className={`mobile-chip ${tab === "clips" ? "active" : ""}`} onClick={() => navigateTab("clips")}>
          <IconClapper size={14} />
          <span>Clips ({clipsComunidad.length})</span>
        </button>
        <button type="button" className={`mobile-chip ${tab === "tienda" ? "active" : ""}`} onClick={() => navigateTab("tienda")}>
          <IconStar size={14} />
          <span>Tienda</span>
        </button>
      </div>

      <div className="vants-body">
        {/* ── Sidebar Izquierda Permanente estilo FACEIT Desktop (228px) ── */}
        <aside className="fc-sidebar" aria-label="Navegación principal" data-testid="vants-sidebar">
          {/* Fila superior: Logo VANTS + Buscar + Shield + Juego activo */}
          <div className="fc-sb-top">
            <button type="button" className="fc-sb-logo-btn" onClick={() => navigateTab("inicio")} title="VANTS Inicio">
              <img src="./brand/vants-mark.png" alt="VANTS" />
            </button>
            <div className="fc-sb-top-icons">
              <button type="button" className="fc-sb-mini-btn" title="Buscar en VANTS" onClick={() => navigateTab("ranking")}>
                <IconSearch size={14} />
              </button>
              <button
                type="button"
                className="fc-sb-mini-btn"
                title={shieldReport?.status === "flagged" ? "VANTS Shield: revisar" : "VANTS Shield activo"}
                onClick={() => navigateTab("shield")}
              >
                <IconShield size={14} style={{ color: shieldReport?.status === "flagged" ? "#ff2946" : "#22c55e" }} />
              </button>
              <button type="button" className="fc-sb-game-chip" onClick={cycleActiveGame} title={`Juego activo: ${activeGameMeta.name} (clic para cambiar)`}>
                {activeGameMeta.label}
              </button>
            </div>
          </div>

          {/* Comunidad / Jugadores conectados */}
          <button type="button" className="fc-sb-friends" onClick={() => navigateTab("ranking")}>
            <span className="fc-sb-item-left">
              <IconUsers size={14} />
              <span>Comunidad</span>
            </span>
            <span className="fc-sb-online-count">
              <span>{jugadores.length}</span>
              <span className="fc-green-dot" />
            </span>
          </button>

          {/* Grupo PLAY / JUGAR */}
          <div className="fc-sb-group">
            <div className="fc-sb-group-head">
              <span>PLAY</span>
              <small>{activeGameMeta.label}</small>
            </div>
            <button type="button" className={`fc-sb-item ${tab === "inicio" ? "active" : ""}`} onClick={() => navigateTab("inicio")}>
              <span className="fc-sb-item-left">
                <IconHome size={15} />
                <span>
                  Inicio
                  <span className="fc-sb-item-sub">Temporada S4</span>
                </span>
              </span>
            </button>
            <button type="button" className={`fc-sb-item ${tab === "torneos" ? "active" : ""}`} onClick={() => navigateTab("torneos")}>
              <span className="fc-sb-item-left">
                <IconTrophy size={15} />
                <span>Torneos</span>
              </span>
              {openTorneosCount > 0 && <span className="fc-sb-pill">{openTorneosCount}</span>}
            </button>
            <button type="button" className={`fc-sb-item ${tab === "lfg" ? "active" : ""}`} onClick={() => navigateTab("lfg")}>
              <span className="fc-sb-item-left">
                <IconCrosshair size={15} />
                <span>Scrims &amp; LFG</span>
              </span>
              <span className="fc-sb-pill red">LIVE</span>
            </button>
            <button type="button" className={`fc-sb-item ${tab === "juegos" ? "active" : ""}`} onClick={() => navigateTab("juegos")}>
              <span className="fc-sb-item-left">
                <IconGamepad size={15} />
                <span>Biblioteca PC</span>
              </span>
            </button>
          </div>

          {/* Grupo Competitivo & Herramientas */}
          <div className="fc-sb-group">
            <button type="button" className={`fc-sb-item ${tab === "ranking" ? "active" : ""}`} onClick={() => navigateTab("ranking")}>
              <span className="fc-sb-item-left">
                <IconPulse size={15} />
                <span>Estadísticas</span>
              </span>
              <span className="fc-form-dots" aria-hidden="true">
                <i /><i /><i /><i /><i className="l" />
              </span>
            </button>
            <button type="button" className={`fc-sb-item ${tab === "clips" ? "active" : ""}`} onClick={() => navigateTab("clips")}>
              <span className="fc-sb-item-left">
                <IconClapper size={15} />
                <span>Clips PC</span>
              </span>
              <span className="fc-sb-pill">{localClips.length || clipsComunidad.length || 0}</span>
            </button>
            <button type="button" className={`fc-sb-item ${tab === "directos" ? "active" : ""}`} onClick={() => navigateTab("directos")}>
              <span className="fc-sb-item-left">
                <IconLiveDot size={14} />
                <span>Directos</span>
              </span>
              {vivos.length > 0 && <span className="fc-sb-pill red">{vivos.length}</span>}
            </button>
            {isPc && (
              <button type="button" className={`fc-sb-item ${tab === "shield" ? "active" : ""}`} onClick={() => navigateTab("shield")}>
                <span className="fc-sb-item-left">
                  <IconShield size={15} />
                  <span>VANTS Shield</span>
                </span>
                <span className={`fc-sb-pill ${shieldReport?.status === "flagged" ? "red" : "ok"}`}>
                  {shieldReport?.status === "flagged" ? "!" : "OK"}
                </span>
              </button>
            )}
            <button type="button" className={`fc-sb-item ${tab === "ia" ? "active" : ""}`} onClick={() => navigateTab("ia")}>
              <span className="fc-sb-item-left">
                <IconBolt size={15} style={{ color: "#ff2946" }} />
                <span>VANTS IA</span>
              </span>
              <span className="fc-sb-pill">IA</span>
            </button>
          </div>

          {/* Clubes / Equipos */}
          <div className="fc-sb-group">
            <div className="fc-sb-group-head">
              <span>Clubes</span>
            </div>
            <div className="fc-sb-clubs">
              <button type="button" className="fc-sb-club-row" onClick={() => openInApp("https://vants.cc/comunidad")}>
                <span className="fc-sb-club-ico">
                  <img src="./brand/vants-mark.png" alt="" />
                </span>
                <span>VANTSGG</span>
              </button>
              {equipos.slice(0, 2).map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  className="fc-sb-club-row"
                  onClick={() => { setRankView("equipos"); navigateTab("ranking"); }}
                >
                  <span className="fc-sb-club-ico">
                    <img src={eq.avatar || "./brand/vants-mark.png"} alt="" />
                  </span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{eq.nombre}</span>
                </button>
              ))}
              <button type="button" className="fc-sb-club-row" onClick={() => openInApp("https://vants.cc/equipos")}>
                <span className="fc-sb-club-ico" style={{ fontSize: 13, fontWeight: 700, color: "#9ba0af" }}>+</span>
                <span>Descubrir</span>
              </button>
            </div>
          </div>

          {/* Caja + Equipo · Buscar compañeros */}
          <button type="button" className="fc-sb-team-box" onClick={() => navigateTab("lfg")}>
            <span style={{ fontSize: 17, lineHeight: 1, fontWeight: 700 }}>+</span>
            <strong>Equipo</strong>
            <span>Buscar compañeros</span>
          </button>

          {/* Footer: Tienda + Perfil del jugador */}
          <div className="fc-sb-footer">
            <button type="button" className={`fc-sb-item ${tab === "legal" ? "active" : ""}`} onClick={() => navigateTab("legal")}>
              <span className="fc-sb-item-left">
                <IconShield size={15} style={{ color: "#9ba0af" }} />
                <span>Legal y privacidad</span>
              </span>
            </button>
            <button type="button" className={`fc-sb-item ${tab === "tienda" ? "active" : ""}`} onClick={() => navigateTab("tienda")}>
              <span className="fc-sb-item-left">
                <IconStar size={15} style={{ color: "#f5c044" }} />
                <span>Tienda</span>
              </span>
              <span className="fc-sb-pill red">PRONTO</span>
            </button>

            <div className="fc-sb-profile">
              <button
                type="button"
                className="fc-sb-profile-btn"
                onClick={() => (session ? navigateTab("perfil") : setShowLoginGate(true))}
              >
                <span className="fc-sb-av">
                  {session?.user.picture ? (
                    <img src={session.user.picture} alt={session.user.name} className="photo" />
                  ) : (
                    <img src="./brand/vants-mark.png" alt="VANTS" className="logo" />
                  )}
                </span>
                <span style={{ minWidth: 0 }}>
                  <div className="fc-sb-nick">{session ? session.user.name : "Invitado"}</div>
                  <div className="fc-sb-status">
                    <span className="fc-green-dot" />
                    <span>{offline ? "Caché" : "En línea"}</span>
                  </div>
                </span>
              </button>
              <button
                type="button"
                className="fc-sb-pro-btn"
                onClick={() => (session ? navigateTab("planes") : setShowLoginGate(true))}
              >
                {session ? "PRO" : "ENTRAR"}
              </button>
            </div>
          </div>
        </aside>

        {/* ── Lienzo Principal ── */}
        <main className="vants-main">
          <div className="vants-container">
            {/* ==================== INICIO (HUB ESTILO FACEIT DESKTOP) ==================== */}
            {tab === "inicio" && (
              <div className="fc-hub" data-testid="vants-faceit-hub">
                {/* 1) Banner Superior Promo VANTS PRO */}
                <section className="fc-promo-banner">
                  <img src="./img/ui/hero-vants.jpg" alt="" className="fc-promo-bg" aria-hidden="true" />
                  <div className="fc-promo-scrim" aria-hidden="true" />
                  <div className="fc-promo-copy">
                    <h1>
                      Mejora cada partida con VANTS <span>PRO</span>
                    </h1>
                    <p>Torneos verificados · VANTS Clipper GPU Instant Replay · Insignias 3D y recompensas</p>
                    <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
                      <button type="button" className="fc-btn-red" onClick={() => navigateTab("planes")}>
                        EXPLORAR PLANES
                      </button>
                      <button type="button" className="fc-btn-ghost" onClick={() => navigateTab("clips")}>
                        Abrir VANTS Clipper
                      </button>
                    </div>
                  </div>
                </section>

                {/* 2) Panel Central PLAY + 3 Tarjetas de Acción Carmesí + Resumen Rango */}
                <section className="fc-play-panel">
                  <div className="fc-play-left">
                    <div className="fc-play-meta-strip">
                      <span className="fc-meta-chip">
                        <span>RANGO VANTS</span>
                        <strong style={{ color: rangoActual.actual.color }}>{rangoActual.actual.nombre}</strong>
                      </span>
                      <span className="fc-meta-chip">
                        <span>VANTS SHIELD</span>
                        <strong style={{ color: shieldReport?.status === "flagged" ? "#ff2946" : "#4ade80" }}>
                          {shieldReport?.status === "flagged" ? "REVISAR" : "VERIFICADO"}
                        </strong>
                      </span>
                      <span className="fc-meta-chip">
                        <span>JUEGO ACTIVO</span>
                        <strong>{activeGameMeta.name}</strong>
                      </span>
                    </div>

                    <div className="fc-action-cards3">
                      <button type="button" className="fc-action-card" onClick={() => navigateTab("lfg")}>
                        <div className="fc-action-card-top">
                          <span className="fc-action-orb">
                            <IconCrosshair size={30} style={{ color: "#ff2946" }} />
                          </span>
                        </div>
                        <div className="fc-action-card-foot">
                          <strong>Emparejamiento &amp; LFG</strong>
                          <span>{lfgListings.length > 0 ? `${lfgListings.length} anuncios activos` : "Buscar equipo o scrim"}</span>
                        </div>
                      </button>

                      <button type="button" className="fc-action-card" onClick={() => navigateTab("ranking")}>
                        <div className="fc-action-card-top green">
                          <span className="fc-action-orb">
                            <IconStar size={30} style={{ color: "#2ee58d" }} />
                          </span>
                        </div>
                        <div className="fc-action-card-foot">
                          <strong>Rankeds VANTS</strong>
                          <span>Temporada S4 · 9 rangos</span>
                        </div>
                      </button>

                      <button type="button" className="fc-action-card" onClick={() => navigateTab("torneos")}>
                        <div className="fc-action-card-top">
                          <span className="fc-action-orb">
                            <IconTrophy size={30} style={{ color: "#f5c044" }} />
                          </span>
                        </div>
                        <div className="fc-action-card-foot">
                          <strong>Torneos</strong>
                          <span>{openTorneosCount > 0 ? `${openTorneosCount} abiertos en el circuito` : "Ver calendario oficial"}</span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Columna derecha de Rango (estilo FACEIT) */}
                  <aside className="fc-rank-aside">
                    <div className="fc-rank-aside-head">
                      <strong>Rango</strong>
                      <button type="button" onClick={() => navigateTab("ranking")}>VER TODO ›</button>
                    </div>
                    <div style={{ fontSize: 12, color: "#9ba0af" }}>
                      {rangoActual.actual.nombre} · {currentXp.toLocaleString("es-VE")} XP
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: "#0b0b10", overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${Math.round(rangoActual.progreso * 100)}%`,
                          height: "100%",
                          background: `linear-gradient(90deg, #ff1f3d, ${rangoActual.actual.color})`,
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 11.5, color: "#7f8494", marginTop: 4 }}>
                      {topPlayer ? (
                        <>
                          Líder actual: <strong style={{ color: "#fff" }}>{topPlayer.nick}</strong> ({topPlayer.xp.toLocaleString("es-VE")} XP)
                        </>
                      ) : (
                        "Compite en torneos para subir en la tabla oficial."
                      )}
                    </div>
                    <button
                      type="button"
                      className="fc-btn-ghost"
                      style={{ marginTop: "auto", width: "100%" }}
                      onClick={() => {
                        const match = PC_GAMES.find((g) => g.id === activeGame) || PC_GAMES[0];
                        if (match) void handleLaunchGame(match);
                      }}
                    >
                      Lanzar {activeGameMeta.name} →
                    </button>
                  </aside>
                </section>

                {/* 3) Bento Inferior de 3 Columnas: Últimos Clips · Streams en Vivo · Tienda & Circuito */}
                <div className="fc-bento3">
                  {/* Col 1: Últimos clips */}
                  <section className="fc-feed-card">
                    <div className="fc-feed-head">
                      <strong>Últimos clips</strong>
                      <button type="button" onClick={() => navigateTab("clips")}>Ver todos →</button>
                    </div>
                    {latestClip ? (
                      <>
                        <button type="button" className="fc-mini-thumb" onClick={() => navigateTab("clips")}>
                          {latestClip.miniatura ? (
                            <img src={latestClip.miniatura} alt={latestClip.titulo} />
                          ) : (
                            <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
                              <img src="./brand/vants-mark.png" alt="" style={{ width: 42, height: 42, objectFit: "contain" }} />
                            </div>
                          )}
                        </button>
                        <div>
                          <strong style={{ fontSize: 13, color: "#fff", display: "block" }}>{latestClip.titulo}</strong>
                          <span className="fc-trow-sub">{latestClip.autor || "Comunidad VANTS"} · {(latestClip.juego || "VANTS").toUpperCase()}</span>
                        </div>
                      </>
                    ) : (
                      <div className="fc-trow-sub">Graba tu primera jugada con F8 en VANTS Clipper.</div>
                    )}
                  </section>

                  {/* Col 2: Streams en vivo */}
                  <section className="fc-feed-card">
                    <div className="fc-feed-head">
                      <strong>Streams en vivo</strong>
                      <button type="button" onClick={() => navigateTab("directos")}>
                        {vivos.length > 0 ? `${vivos.length} en directo →` : "Ver canales →"}
                      </button>
                    </div>
                    {(vivos[0] || directos[0]) ? (
                      <>
                        <button
                          type="button"
                          className="fc-mini-thumb"
                          onClick={() => verDirecto(vivos[0] || directos[0])}
                        >
                          {(vivos[0] || directos[0]).miniatura ? (
                            <img src={(vivos[0] || directos[0]).miniatura!} alt={(vivos[0] || directos[0]).nombre} />
                          ) : (
                            <div style={{ height: "100%", display: "grid", placeItems: "center", background: "#0b0b12" }}>
                              <img src="./brand/vants-mark.png" alt="" style={{ width: 42, height: 42, objectFit: "contain" }} />
                            </div>
                          )}
                        </button>
                        <div>
                          <strong style={{ fontSize: 13, color: "#fff", display: "block" }}>
                            {(vivos[0] || directos[0]).nombre}
                          </strong>
                          <span className="fc-trow-sub">
                            {(vivos[0] || directos[0]).en_vivo
                              ? `EN VIVO · ${(vivos[0] || directos[0]).juego || "Directo"}`
                              : `Canal oficial · ${(vivos[0] || directos[0]).plataforma.toUpperCase()}`}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="fc-trow-sub">Sin canales registrados todavía.</div>
                    )}
                  </section>

                  {/* Col 3: Tienda VANTS (Muy pronto) */}
                  <section className="fc-feed-card">
                    <div className="fc-feed-head">
                      <strong>Tienda VANTS</strong>
                      <button type="button" onClick={() => navigateTab("tienda")}>Ver adelanto →</button>
                    </div>
                    <button
                      type="button"
                      className="fc-mini-thumb"
                      onClick={() => navigateTab("tienda")}
                      style={{ background: "radial-gradient(220px 110px at 50% 48%, rgba(255,31,61,0.28), #0a0a0f 75%)" }}
                    >
                      <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
                        <img src="./brand/vants-mark.png" alt="Tienda VANTS" style={{ width: 54, height: 54, objectFit: "contain" }} />
                      </div>
                    </button>
                    <div>
                      <strong style={{ fontSize: 13, color: "#fff", display: "block" }}>TIENDA OFICIAL · MUY PRONTO</strong>
                      <span className="fc-trow-sub">Pases, recompensas y merch oficial de VANTS GAMES.</span>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* ==================== TORNEOS (EN VIVO DESDE VANTS.CC) ==================== */}
            {tab === "torneos" && (
              <TorneosDesktopPanel
                torneos={torneos}
                loading={loading}
                selectedGame=""
                onRefresh={() => void refreshData()}
              />
            )}

            {/* ==================== SCRIMS & LFG (EN VIVO DESDE /INT/COMMUNITY/LFG) ==================== */}
            {tab === "lfg" && (
              <LfgDesktopPanel
                listings={lfgListings}
                loading={loading}
                onRefresh={() => void refreshData()}
              />
            )}

            {/* ==================== TIENDA (MUY PRONTO · LOGO VANTS) ==================== */}
            {tab === "tienda" && (
              <TiendaDesktopPanel onGoPlanes={() => navigateTab("planes")} />
            )}

            {/* ==================== LANZADOR PC (diseño modular) ==================== */}
            {tab === "juegos" && isPc && (
              <div className="launcher-pc">
                <section className="launcher-banner">
                  <img src="./img/ui/hero-vants.jpg" alt="" className="launcher-banner-bg" />
                  <div className="launcher-banner-scrim" />
                  <div className="launcher-banner-copy">
                    <h1 className="launcher-title">
                      BIBLIOTECA <span>COMPETITIVA</span>
                    </h1>
                    <div className="launcher-subtitle">
                      TU <span>ARSENAL</span> VERIFICADO PARA EL <span>CIRCUITO</span>
                    </div>
                    <p>Juegos oficiales del circuito VANTS con estado del anti-cheat, inicio en un clic y acceso directo a sus torneos.</p>
                  </div>
                </section>

                <div className="launcher-games">
                  {PC_GAMES.slice(0, 6).map((g) => (
                    <article key={g.id} className="launcher-game" onClick={() => void handleLaunchGame(g)}>
                      <img src={g.cover} alt={g.name} className="launcher-game-img oficial" loading="lazy" />
                      <div className="launcher-game-scrim" />
                      <div className="launcher-game-foot">
                        <div className="launcher-game-name">{g.shortTitle}</div>
                        <button
                          type="button"
                          className="launcher-play-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleLaunchGame(g);
                          }}
                        >
                          <IconPlay size={11} />
                          <span>Jugar Ahora</span>
                        </button>
                        {(() => {
                          const ac = ANTICHEAT_JUEGO[g.id];
                          const activo = ac ? Boolean(shieldReport?.activeAntiCheats.some((x) => x.id === ac.id)) : false;
                          return (
                            <div className={`launcher-online ${ac && !activo ? "inactivo" : ""}`} title={ac ? `${ac.nombre}: ${activo ? "activo" : "no detectado"}` : "Sin anti-cheat de kernel"}>
                              <i /> {ac ? `${ac.nombre} ${activo ? "activo" : "inactivo"}` : "Listo para jugar"}
                            </div>
                          );
                        })()}
                      </div>
                    </article>
                  ))}
                </div>

                <div className="launcher-widgets">
                  <section className="launcher-widget">
                    <h2 className="launcher-widget-title">Acceso Rápido</h2>
                    <div className="quick-access-row">
                      <button type="button" className="quick-btn" onClick={() => setTab("perfil")}>
                        <IconGear size={26} style={{ color: "#9aa0ad" }} />
                        <span>Configuración del Launcher</span>
                      </button>
                      <button type="button" className="quick-btn" onClick={() => openInApp("https://vants.cc/torneos")}>
                        <IconRocket size={26} style={{ color: "#ff4d8d" }} />
                        <span>Ver Torneos</span>
                      </button>
                      <button type="button" className="quick-btn" onClick={() => openInApp("https://vants.cc/soporte")}>
                        <IconHeadset size={26} style={{ color: "#b07cff" }} />
                        <span>Soporte</span>
                      </button>
                    </div>
                  </section>

                  <section className="launcher-widget launcher-status">
                    <h2 className="launcher-widget-title">Estado del Launcher</h2>
                    <div className="launcher-status-body">
                      <div className="launcher-status-check">
                        <IconCheck size={26} />
                      </div>
                      <div>
                        <div className="launcher-status-title">Todo listo para jugar</div>
                        <div className="launcher-status-sub">Tus juegos están disponibles</div>
                      </div>
                    </div>
                    <button type="button" className="launcher-refresh-btn" onClick={handleRefreshGames}>
                      <IconRefresh size={14} />
                      <span>{refreshingGames ? "Actualizando…" : "Actualizar Juegos"}</span>
                    </button>
                  </section>

                  <section className="launcher-widget">
                    <div className="panel-header-row" style={{ marginBottom: 10 }}>
                      <h2 className="launcher-widget-title" style={{ margin: 0 }}>
                        Noticias y Novedades
                      </h2>
                      <button type="button" className="pill-ghost-btn" onClick={() => openInApp("https://vants.cc/torneos")}>
                        Ver todas →
                      </button>
                    </div>
                    <div className="news-mini" onClick={() => openInApp("https://vants.cc/torneos")}>
                      <img src="./img/ui/news-stadium.jpg" alt="VANTS Open 2026" className="news-mini-thumb" />
                      <div className="news-mini-copy">
                        <div className="news-mini-title">VANTS OPEN 2026</div>
                        <p>¡Prepárate para el torneo más competitivo de LATAM!</p>
                        <span className="news-mini-date">
                          <IconCalendar size={11} /> 24 Nov • Torneos
                        </span>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* ==================== JUEGOS / LANZADOR ==================== */}
            {tab === "juegos" && !isPc && (
              <>
                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">{isPc ? "EJECUCIÓN DIRECTA" : "CIRCUITO MÓVIL & MULTIPLATAFORMA"}</div>
                    <h1>{isPc ? "LANZADOR DE JUEGOS Y TORNEOS PC" : "TORNEOS Y JUEGOS VANTS MÓVIL"}</h1>
                    <p>
                      {isPc
                        ? "Inicia tus títulos instalados en Riot Client, Steam o Epic Games con un clic o consulta sus torneos activos."
                        : "Selecciona tu disciplina competitiva para inscribirte en salas, copas 1v1 o torneos de escuadra."}
                    </p>
                  </div>
                  <div className="carbon-tabs" role="tablist">
                    {(
                      [
                        { id: "todos", label: "TODOS" },
                        { id: "fps", label: "TACTICAL FPS" },
                        { id: "royale", label: "BATTLE ROYALE" },
                        { id: "moba", label: "MOBA & LIGAS" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={gameCat === cat.id}
                        className={`carbon-tab ${gameCat === cat.id ? "active" : ""}`}
                        onClick={() => setGameCat(cat.id)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid-cards">
                  {filteredGames.map((g) => (
                    <article key={g.id} className="card game-card">
                      <div className="game-cover-wrap">
                        <img src={g.cover} alt={g.name} className="game-cover-img" loading="lazy" />
                        <div className="game-cover-scrim" />
                        <span className="game-cover-badge">{g.platformLabel}</span>
                      </div>
                      <div className="game-card-body">
                        <div style={{ width: 36, height: 2, background: g.accent }} />
                        <h2 className="card-title">{g.name}</h2>
                        <p className="card-meta">{g.subtitle}</p>
                        <div className="card-actions">
                          <button type="button" className="btn primary" onClick={() => void handleLaunchGame(g)}>
                            <IconPlay size={14} />
                            <span>{isPc ? `ABRIR ${g.shortTitle}` : "VER TORNEOS"}</span>
                          </button>
                          {isPc && (
                            <button type="button" className="btn" onClick={() => openInApp(g.webFallback)}>
                              <span>BRACKETS</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}

            {/* ==================== CLIPS PC (diseño modular) ==================== */}
            {tab === "clips" && isPc && (
              <div className="clips-pc">
                <section className="clips-banner oficial">
                  <img src="./img/ui/hero-vants.jpg" alt="" className="clips-banner-bg" />
                  <div className="clips-banner-scrim" />
                  <img src="./brand/vants-wordmark.png" alt="VANTS" className="clips-banner-marca" />
                  <div className="clips-banner-copy">
                    <div className="clips-banner-icon">
                      <IconClapper size={34} />
                    </div>
                    <div>
                      <h1 className="clips-title">Clips PC</h1>
                      <p>Tus mejores jugadas, en un solo lugar</p>
                    </div>
                  </div>
                  <div className="clips-banner-actions">
                    <button type="button" className="clips-record-btn" onClick={handleRecordClip}>
                      <IconVideoCam size={16} />
                      <span>Grabar Clip</span>
                    </button>
                    <button type="button" className="clips-config-btn" onClick={() => setTab("perfil")}>
                      <IconGear size={16} />
                      <span>Configuración</span>
                    </button>
                  </div>
                </section>

                <VantsClipperPanel onToast={showToast} />
                <AutomatizacionPanel token={session?.token ?? null} onToast={showToast} />

                <div className="clips-tabs-row">
                  <div className="clips-tabs" role="tablist">
                    {(
                      [
                        { id: "mis", label: "Mis Clips", icon: <IconUser size={15} /> },
                        { id: "comunidad", label: "Comunidad", icon: <IconGlobe size={15} /> },
                        { id: "destacados", label: "Destacados", icon: <IconStar size={15} /> },
                        { id: "favoritos", label: "Favoritos", icon: <IconHeart size={15} /> },
                      ] as { id: ClipsPcTab; label: string; icon: ReactNode }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={clipsTab === t.id}
                        className={`clips-tab ${clipsTab === t.id ? "active" : ""}`}
                        onClick={() => setClipsTab(t.id)}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                  <label className="clips-search">
                    <IconSearch size={15} />
                    <input
                      type="search"
                      placeholder="Buscar clips..."
                      value={clipQuery}
                      onChange={(e) => setClipQuery(e.target.value)}
                    />
                  </label>
                </div>

                <div className="clips-top-split">
                  <section className="clips-detect">
                    <div className="clips-detect-head">
                      <IconCrosshair size={26} style={{ color: "var(--red)" }} />
                      <div>
                        <div className="clips-detect-title">Detección Automática</div>
                        <div className="clips-detect-ok">
                          <IconCheck size={12} /> {scanningClips ? "Escaneando…" : "Activa"}
                        </div>
                      </div>
                    </div>
                    <div className="clips-detect-body">
                      <div>
                        <div className="clips-detect-label">Capturas encontradas</div>
                        <div className="clips-detect-count">{localClips.length}</div>
                      </div>
                      <div
                        className="clips-detect-preview"
                        onClick={() => (localClipViews[0] ? localClipViews[0].onPlay() : void scanLocalClips())}
                      >
                        {localClipViews[0] ? renderClipThumb(localClipViews[0]) : <div className="clips-thumb-fallback" />}
                        <span className="clips-corner tl" />
                        <span className="clips-corner tr" />
                        <span className="clips-corner bl" />
                        <span className="clips-corner br" />
                        <span className="clips-play-dot">
                          <IconPlay size={14} />
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="clips-detect-btn"
                      onClick={() => {
                        setClipsTab("mis");
                        void scanLocalClips();
                      }}
                    >
                      Ver clips detectados →
                    </button>
                  </section>

                  <section className="clips-featured">
                    <div className="clips-section-head">
                      <h2>
                        <IconFlame size={18} style={{ color: "var(--red)" }} />
                        <span>Clips Destacados</span>
                      </h2>
                      <button type="button" className="clips-link" onClick={() => setClipsTab("destacados")}>
                        Ver todos →
                      </button>
                    </div>
                    {featuredClipViews.length === 0 ? (
                      <div className="clips-empty">Aún no hay clips destacados. ¡Sube el primero!</div>
                    ) : (
                      <div className="clips-featured-wrap">
                        <button
                          type="button"
                          className="clips-arrow left"
                          aria-label="Anterior"
                          onClick={() => setFeatOffset((o) => Math.max(0, o - 1))}
                          disabled={featOffset === 0}
                        >
                          <IconChevronLeft size={16} />
                        </button>
                        <div className="clips-featured-grid">
                          {featuredClipViews.slice(featOffset, featOffset + 4).map((c) => (
                            <article key={c.id} className="clips-card feat" onClick={c.onPlay}>
                              <div className="clips-thumb">
                                {renderClipThumb(c)}
                                <span className="clips-badge-br">{c.badge}</span>
                                <span className="clips-play-dot">
                                  <IconPlay size={14} />
                                </span>
                              </div>
                              <div className="clips-card-body">
                                <div className="clips-card-title">{c.title}</div>
                                <div className="clips-card-meta">
                                  <span>{c.author}</span>
                                  <span>{c.when}</span>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="clips-arrow right"
                          aria-label="Siguiente"
                          onClick={() => setFeatOffset((o) => Math.min(Math.max(0, featuredClipViews.length - 4), o + 1))}
                          disabled={featOffset >= featuredClipViews.length - 4}
                        >
                          <IconChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </section>
                </div>

                <section className="clips-latest">
                  <div className="clips-section-head">
                    <h2>
                      <IconClapper size={18} style={{ color: "var(--red)" }} />
                      <span>Últimos Clips</span>
                    </h2>
                    <div className="clips-filters">
                      {CLIP_GAME_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`clips-pill ${clipFilter === f.id ? "active" : ""}`}
                          onClick={() => setClipFilter(f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                      <select
                        className="clips-sort"
                        value={clipSort}
                        onChange={(e) => setClipSort(e.target.value as "recientes" | "antiguos")}
                        aria-label="Ordenar clips"
                      >
                        <option value="recientes">Más recientes</option>
                        <option value="antiguos">Más antiguos</option>
                      </select>
                    </div>
                  </div>

                  {clipsPcList.length === 0 ? (
                    <div className="clips-empty big">
                      {clipsTab === "mis" ? (
                        <>
                          <div>
                            No hay grabaciones locales detectadas. Rutas monitorizadas:{" "}
                            <span className="mono">
                              {localFolders.length
                                ? localFolders.join(" · ")
                                : "Videos/VALORANT · Videos/CS2 · Videos/Captures · Razer Cortex/GameClips"}
                            </span>
                          </div>
                          <button type="button" className="clips-link" onClick={() => setClipsTab("comunidad")}>
                            Ver clips de la comunidad →
                          </button>
                        </>
                      ) : clipsTab === "favoritos" ? (
                        "Aún no tienes favoritos. Marca clips con el icono de guardar."
                      ) : (
                        "No hay clips para este filtro. Prueba con otro juego o búsqueda."
                      )}
                    </div>
                  ) : (
                    <div className="clips-grid">
                      {clipsPcList.slice(0, 16).map((c) => (
                        <article key={c.id} className="clips-card" onClick={c.onPlay}>
                          <div className="clips-thumb">
                            {renderClipThumb(c)}
                            <span className="clips-badge-br">{c.badge}</span>
                            <span className="clips-play-dot">
                              <IconPlay size={16} />
                            </span>
                          </div>
                          <div className="clips-card-body row">
                            <div className="clips-card-main">
                              <div className="clips-card-title">{c.title}</div>
                              <div className="clips-card-meta">
                                <span>{c.game || c.author}</span>
                                <span>{c.when}</span>
                              </div>
                              {c.source === "local" && c.path && desktop?.nubeSubir && (
                                <ClipNube
                                  entrada={nubeMap[c.path]}
                                  fase={nubeFase[c.path]}
                                  onSubir={(yt) => void subirClipLocal(c.path!, yt)}
                                />
                              )}
                            </div>
                            <button
                              type="button"
                              className={`clips-fav ${clipFavs.includes(c.id) ? "on" : ""}`}
                              aria-label="Guardar en favoritos"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleClipFav(c.id);
                              }}
                            >
                              <IconBookmark size={16} />
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ==================== CLIPS ==================== */}
            {tab === "clips" && !isPc && (
              <>
                {isPc && (
                  <>
                    <div className="section-head">
                      <div className="section-head-titles">
                        <div className="eyebrow">DISCO LOCAL · RAZER CORTEX &amp; VIDEOS</div>
                        <h1>CLIPS DETECTADOS EN ESTE PC ({localClips.length})</h1>
                      </div>
                      <button type="button" className="btn" onClick={() => void scanLocalClips()}>
                        <IconRefresh size={14} />
                        <span>{scanningClips ? "ESCANEANDO…" : "RE-ESCANEAR CARPETAS"}</span>
                      </button>
                    </div>

                    {localClips.length === 0 ? (
                      <div className="card" style={{ marginBottom: 24 }}>
                        <h3 className="card-title">SIN GRABACIONES LOCALES DETECTADAS</h3>
                        <p className="card-meta">
                          Rutas monitorizadas:{" "}
                          <span className="mono">
                            {localFolders.length
                              ? localFolders.join(" · ")
                              : "Videos/VALORANT · Videos/CS2 · Videos/Captures · Razer Cortex/GameClips"}
                          </span>
                        </p>
                      </div>
                    ) : (
                      <div className="grid-cards">
                        {localClips.map((clip) => (
                          <article key={clip.path} className="card">
                            <div className="card-accent-top" style={{ background: "var(--red)" }} />
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                              <span className="tag red">{clip.game}</span>
                              <span className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                                {clip.sizeMb} MB
                              </span>
                            </div>
                            <h3 className="card-title" style={{ fontSize: 16, wordBreak: "break-word" }}>
                              {clip.name}
                            </h3>
                            <p className="card-meta mono">
                              {new Date(clip.mtimeMs).toLocaleDateString("es-ES", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                            <div className="card-actions">
                              <button
                                type="button"
                                className="btn primary sm"
                                onClick={() => void desktop?.openClipFile(clip.path)}
                              >
                                <IconPlay size={13} />
                                <span>REPRODUCIR</span>
                              </button>
                              <button
                                type="button"
                                className="btn sm"
                                onClick={() => void desktop?.revealClipFolder(clip.path)}
                              >
                                <IconFolder size={14} />
                                <span>CARPETA</span>
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">HIGHLIGHTS VERIFICADOS</div>
                    <h2>CLIPS DE LA COMUNIDAD VANTS</h2>
                  </div>
                  <div className="carbon-tabs" role="tablist">
                    {["todos", "valorant", "cs2", "fortnite"].map((g) => (
                      <button
                        key={g}
                        type="button"
                        role="tab"
                        aria-selected={clipFilter === g}
                        className={`carbon-tab ${clipFilter === g ? "active" : ""}`}
                        onClick={() => setClipFilter(g)}
                      >
                        {g.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredClips.length === 0 ? (
                  <div className="card">
                    <h3 className="card-title">NO HAY CLIPS EN ESTE FILTRO</h3>
                    <p className="card-meta">Prueba seleccionando otra disciplina o sincroniza nuevamente.</p>
                  </div>
                ) : (
                  <div className="grid-cards">
                    {filteredClips.slice(0, 18).map((c) => (
                      <article key={c.id} className="card media-card">
                        <div className="media-thumb-wrap">
                          {c.miniatura ? (
                            <img src={c.miniatura} alt={c.titulo} className="media-thumb" loading="lazy" />
                          ) : (
                            <div className="media-thumb-fallback">
                              <IconFilm size={26} />
                            </div>
                          )}
                          <div className="media-badge-tl">
                            <span className="tag">{c.juego.toUpperCase()}</span>
                          </div>
                          <span className="media-badge-br">{c.plataforma.toUpperCase()}</span>
                        </div>
                        <div className="media-body">
                          <h3 className="card-title" style={{ fontSize: 16 }}>
                            {c.titulo}
                          </h3>
                          <p className="card-meta">{c.autor || "Competidor VANTS"}</p>
                          <div className="card-actions">
                            <button type="button" className="btn primary sm" onClick={() => openUrl(c.url)}>
                              <IconPlay size={13} />
                              <span>VER JUGADA</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ==================== DIRECTOS ==================== */}
            {tab === "directos" && (
              <>
                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">TRANSMISIONES DEL CIRCUITO</div>
                    <h1>DIRECTOS TWITCH &amp; KICK ({vivos.length} EN VIVO)</h1>
                    <p>Sigue a tus streamers favoritos de la comunidad VANTS en Twitch y Kick.</p>
                  </div>
                  <div className="btn-row">
                    <div className="carbon-tabs" role="tablist">
                      {(
                        [
                          { id: "todos", label: "TODOS" },
                          { id: "vivo", label: `EN VIVO (${vivos.length})` },
                          { id: "twitch", label: "TWITCH" },
                          { id: "kick", label: "KICK" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          role="tab"
                          aria-selected={streamFilter === f.id}
                          className={`carbon-tab ${streamFilter === f.id ? "active" : ""}`}
                          onClick={() => setStreamFilter(f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="search-wrap">
                      <IconSearch size={15} />
                      <input
                        id="streams-search"
                        type="search"
                        className="search-input"
                        placeholder="Buscar streamers…"
                        value={searchStreams}
                        onChange={(e) => setSearchStreams(e.target.value)}
                      />
                    </div>
                    <button type="button" className="btn sm" onClick={() => openInApp("https://vants.cc/entrar")}>
                      <IconUserPlus size={14} />
                      <span>CONECTAR CUENTAS</span>
                    </button>
                    <button type="button" className="btn primary sm" onClick={() => void refreshData()}>
                      <IconRefresh size={14} />
                      <span>ACTUALIZAR</span>
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="empty-note">CARGANDO CANALES EN VIVO…</div>
                ) : (
                  <>
                    {destacadoDirecto && (
                      <div className="live-layout">
                        <article className="live-featured">
                          <div
                            className="live-player"
                            role="button"
                            tabIndex={0}
                            onClick={() => verDirecto(destacadoDirecto)}
                            onKeyDown={(e) => e.key === "Enter" && verDirecto(destacadoDirecto)}
                          >
                            {destacadoDirecto.miniatura ? (
                              <img src={destacadoDirecto.miniatura} alt={destacadoDirecto.nombre} className="live-thumb" loading="lazy" />
                            ) : (
                              <div className="live-thumb-fallback">
                                <IconBroadcast size={42} />
                              </div>
                            )}
                            <div className="live-player-scrim" />
                            <span className="live-badge">
                              <IconLiveDot size={11} /> EN VIVO
                            </span>
                            {destacadoDirecto.espectadores != null && (
                              <span className="live-viewers">
                                <IconUsers size={13} /> {destacadoDirecto.espectadores}
                              </span>
                            )}
                            <span className="live-play-ring">
                              <IconPlay size={30} />
                            </span>
                          </div>
                          <div className="live-meta">
                            <div className="live-avatar">{destacadoDirecto.nombre.slice(0, 2).toUpperCase()}</div>
                            <div className="live-meta-text">
                              <h2 className="card-title">{destacadoDirecto.nombre}</h2>
                              <p className="card-meta">
                                {destacadoDirecto.titulo || destacadoDirecto.juego || "Transmisión en vivo de la comunidad VANTS"}
                              </p>
                              <div className="tag-row">
                                <span className="tag">{destacadoDirecto.plataforma.toUpperCase()}</span>
                                {destacadoDirecto.juego && <span className="tag red">{destacadoDirecto.juego}</span>}
                              </div>
                              <div className="btn-row">
                                <button type="button" className="btn primary sm" onClick={() => verDirecto(destacadoDirecto)}>
                                  <span>VER EN VIVO AQUÍ</span>
                                  <IconExternal size={13} />
                                </button>
                                <button type="button" className="btn sm" onClick={() => verDirecto(destacadoDirecto)}>
                                  <IconHeart size={14} />
                                  <span>SEGUIR</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>

                        <aside className="live-top">
                          <div className="live-top-head">
                            <IconFlame size={15} />
                            <span>TOP EN VIVO</span>
                          </div>
                          {topVivos.map((d, i) => (
                            <div
                              key={`${d.plataforma}:${d.canal}:top`}
                              className="live-top-row"
                              role="button"
                              tabIndex={0}
                              onClick={() => verDirecto(d)}
                              onKeyDown={(e) => e.key === "Enter" && verDirecto(d)}
                            >
                              <span className={`live-top-pos ${i === 0 ? "gold" : ""}`}>{i + 1}</span>
                              {d.miniatura ? (
                                <img src={d.miniatura} alt="" className="live-top-avatar" loading="lazy" />
                              ) : (
                                <span className="live-top-avatar">{d.nombre.slice(0, 2).toUpperCase()}</span>
                              )}
                              <div className="live-top-info">
                                <span className="live-top-nick">{d.nombre}</span>
                                <span className="live-top-sub">{d.juego || d.plataforma.toUpperCase()}</span>
                              </div>
                              <span className="live-top-viewers">{d.espectadores != null ? d.espectadores : "—"}</span>
                            </div>
                          ))}
                          {vivos.length > 3 && (
                            <button type="button" className="live-top-more" onClick={() => setStreamFilter("vivo")}>
                              <span>VER TODOS</span>
                              <IconChevronRight size={13} />
                            </button>
                          )}
                        </aside>
                      </div>
                    )}

                    {restoDirectos.length > 0 && (
                      <>
                        <div className="section-head slim">
                          <div className="section-head-titles">
                            <div className="eyebrow">CANALES EN VIVO</div>
                            <h2>TODOS LOS DIRECTOS ({restoDirectos.length})</h2>
                          </div>
                        </div>
                        <div className="grid-cards">
                          {restoDirectos.map((d) => (
                            <article key={`${d.plataforma}:${d.canal}`} className="card media-card">
                              <div className="media-thumb-wrap">
                                {d.miniatura ? (
                                  <img src={d.miniatura} alt={d.nombre} className="media-thumb" loading="lazy" />
                                ) : (
                                  <div className="media-thumb-fallback">
                                    <IconBroadcast size={28} />
                                  </div>
                                )}
                                <div className="media-badge-tl">
                                  <span className={`tag ${d.en_vivo ? "red" : ""}`}>{d.en_vivo ? "EN VIVO" : "OFFLINE"}</span>
                                </div>
                                <span className="media-badge-br">
                                  {d.en_vivo && d.espectadores != null
                                    ? `${d.espectadores} ESPECTADORES`
                                    : d.plataforma.toUpperCase()}
                                </span>
                              </div>
                              <div className="media-body">
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                  <h2 className="card-title" style={{ fontSize: 18 }}>
                                    {d.nombre}
                                  </h2>
                                  <span className="tag">{d.plataforma.toUpperCase()}</span>
                                </div>
                                <p className="card-meta">{d.titulo || d.juego || "Canal verificado de la red VANTS"}</p>
                                <div className="card-actions">
                                  <button type="button" className="btn primary sm" onClick={() => verDirecto(d)}>
                                    <span>{isPc ? "VER EN EL LAUNCHER" : "ABRIR TRANSMISIÓN"}</span>
                                    <IconExternal size={13} />
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      </>
                    )}

                    {!destacadoDirecto && restoDirectos.length === 0 && (
                      <div className="empty-note">NO HAY CANALES EN VIVO AHORA MISMO. VUELVE A INTENTARLO MÁS TARDE.</div>
                    )}
                  </>
                )}
              </>
            )}

            {/* ==================== RANKING & EQUIPOS ==================== */}
            {tab === "ranking" && (
              <>
                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">CLASIFICACIÓN OFICIAL</div>
                    <h1>
                      {rankView === "jugadores"
                        ? `RANKING DE COMPETIDORES (${jugadores.length})`
                        : `EQUIPOS FACEIT REGISTRADOS (${equipos.length})`}
                    </h1>
                  </div>
                  <div className="btn-row">
                    <div className="carbon-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={rankView === "jugadores"}
                        className={`carbon-tab ${rankView === "jugadores" ? "active" : ""}`}
                        onClick={() => setRankView("jugadores")}
                      >
                        JUGADORES TOP
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={rankView === "equipos"}
                        className={`carbon-tab ${rankView === "equipos" ? "active" : ""}`}
                        onClick={() => setRankView("equipos")}
                      >
                        EQUIPOS FACEIT ({equipos.length})
                      </button>
                    </div>

                    {rankView === "jugadores" && (
                      <div className="search-wrap">
                        <IconSearch size={15} />
                        <input
                          id="ranking-player-search"
                          type="search"
                          className="search-input"
                          placeholder="Filtrar por nick…"
                          value={searchRank}
                          onChange={(e) => setSearchRank(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {rankView === "jugadores" ? (
                  <div className="rank-layout">
                  <div className="rank-main">
                    {!searchRank.trim() && filteredJugadores.length >= 3 && (
                      <div className="podium-grid">
                        {[1, 0, 2].map((idx) => {
                          const j = filteredJugadores[idx];
                          if (!j) return null;
                          const accent = idx === 0 ? "#f5c044" : idx === 1 ? "#dce2ec" : "#e08b56";
                          const clase = idx === 0 ? "p1" : idx === 1 ? "p2" : "p3";
                          return (
                            <div
                              key={j.pid}
                              className={`podium-card ${clase}`}
                              onClick={() => {
                                void cargarPerfilPorPid(j.pid);
                                setTab("perfil");
                              }}
                            >
                              <div className="card-accent-top" style={{ background: accent }} />
                              {idx === 0 && (
                                <div className="podium-crown">
                                  <IconCrown size={24} />
                                </div>
                              )}
                              <div className="podium-rank" style={{ color: accent }}>
                                #{idx + 1}
                              </div>
                              {j.avatar ? (
                                <img src={j.avatar} alt={j.nick} className="rank-avatar podium-avatar" loading="lazy" />
                              ) : (
                                <div className="rank-avatar podium-avatar">{j.nick.slice(0, 2).toUpperCase()}</div>
                              )}
                              <div className="podium-info">
                                <div className="rank-nick">
                                  <span>{j.nick}</span>
                                  {j.sello && <span className="tag gold">{j.sello}</span>}
                                </div>
                                <div className="podium-xp pro-podio-xp"><EmblemaRangoXp xp={j.xp} size={26} /> {j.xp} XP</div>
                                <div className="podium-elo">
                                  {j.elo != null ? `${j.elo} ELO` : "SIN ELO"}
                                  {j.nivel != null && <span className="tag ok">Lv. {j.nivel}</span>}
                                </div>
                              </div>
                              <span className="podium-ver">
                                <span>VER PERFIL</span>
                                <IconChevronRight size={13} />
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                      <section className="rank-table">
                        <div className="rank-table-head">
                          <IconTrophy size={16} />
                          <span>TOP {filteredJugadores.length} JUGADORES</span>
                          <span className="rank-table-note">Toca una fila para inspeccionar banner e insignias</span>
                        </div>
                        <div className="rank-table-cols">
                          <span>#</span>
                          <span>JUGADOR</span>
                          <span>XP</span>
                          <span>ELO</span>
                          <span>RANGO</span>
                        </div>
                        <div className="rank-tbody">
                          {filteredJugadores.map((j, idx) => (
                            <div
                              key={j.pid}
                              className="rank-trow"
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                void cargarPerfilPorPid(j.pid);
                                setTab("perfil");
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  void cargarPerfilPorPid(j.pid);
                                  setTab("perfil");
                                }
                              }}
                            >
                              <span className={`rank-t-pos ${idx < 3 ? `m${idx + 1}` : ""}`}>{idx + 1}</span>
                              {j.avatar ? (
                                <img src={j.avatar} alt={j.nick} className="rank-avatar" loading="lazy" />
                              ) : (
                                <div className="rank-avatar">{j.nick.slice(0, 2).toUpperCase()}</div>
                              )}
                              <div className="rank-t-nick">
                                <span>{j.nick}</span>
                                {j.sello && <span className="tag red">{j.sello}</span>}
                                {j.fundador && <span className="tag gold">FUNDADOR</span>}
                              </div>
                              <span className="rank-t-xp mono">{j.xp}</span>
                              <span className="rank-t-elo mono">{j.elo != null ? j.elo : "—"}</span>
                              <span className="rank-t-lvl pro-rango-celda" title={j.nivel != null ? `FACEIT nivel ${j.nivel}` : undefined}>
                                <EmblemaRangoXp xp={j.xp} size={30} />
                                <span>{rangoDeXp(j.xp).actual.nombre}</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    <aside className="rank-side">
                      <section className="rank-me">
                        <div className="rank-me-head">
                          <IconUser size={16} />
                          <span>TUS ESTADÍSTICAS</span>
                        </div>
                        {yoRanking ? (
                          <>
                            <div className="rank-me-row">
                              {yoRanking.j.avatar ? (
                                <img src={yoRanking.j.avatar} alt={yoRanking.j.nick} className="rank-avatar" loading="lazy" />
                              ) : (
                                <div className="rank-avatar">{yoRanking.j.nick.slice(0, 2).toUpperCase()}</div>
                              )}
                              <div className="rank-me-nick">
                                <strong>{yoRanking.j.nick}</strong>
                                <span>Posición #{yoRanking.pos} del ranking VANTS</span>
                              </div>
                              {yoRanking.j.nivel != null && <span className="tag gold">NIVEL {yoRanking.j.nivel}</span>}
                            </div>
                            <div className="rank-me-stats">
                              <div>
                                <strong className="mono">{yoRanking.j.xp}</strong>
                                <span>XP</span>
                              </div>
                              <div>
                                <strong className="mono">{yoRanking.j.elo != null ? yoRanking.j.elo : "—"}</strong>
                                <span>ELO</span>
                              </div>
                              <div>
                                <strong className="mono">#{yoRanking.pos}</strong>
                                <span>POSICIÓN</span>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="rank-me-empty">
                            <p>Inicia sesión con VANTS Identity para ver tu XP, tu ELO y tu posición en el ranking global.</p>
                            <button type="button" className="btn primary sm" onClick={() => setTab("perfil")}>
                              <span>IR A MI PERFIL</span>
                            </button>
                          </div>
                        )}
                      </section>

                      <section className="rank-global">
                        <div className="rank-me-head">
                          <IconPulse size={16} />
                          <span>ESTADÍSTICAS GLOBALES</span>
                        </div>
                        <div className="rank-global-grid">
                          <div>
                            <strong>{jugadores.length}</strong>
                            <span>Jugadores</span>
                          </div>
                          <div>
                            <strong>11</strong>
                            <span>Juegos</span>
                          </div>
                          <div>
                            <strong>{vivos.length}</strong>
                            <span>En vivo</span>
                          </div>
                          <div>
                            <strong>24/7</strong>
                            <span>Competitivo</span>
                          </div>
                        </div>
                      </section>

                      <section
                        className="rank-ranked"
                        role="button"
                        tabIndex={0}
                        onClick={() => openInApp("https://vants.cc/ranked")}
                        onKeyDown={(e) => e.key === "Enter" && openInApp("https://vants.cc/ranked")}
                      >
                        <IconCrown size={22} />
                        <div className="rank-ranked-text">
                          <strong>VANTS RANKED</strong>
                          <span>Compite, sube de nivel y demuestra tu talento.</span>
                        </div>
                        <IconChevronRight size={16} />
                      </section>
                    </aside>
                  </div>
                ) : (
                  <div className="grid-cards">
                    {equipos.map((eq) => (
                      <article key={eq.id} className="card">
                        <div className="card-accent-top" style={{ background: "var(--orange)" }} />
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          {eq.avatar ? (
                            <img
                              src={eq.avatar}
                              alt={eq.nombre}
                              className="rank-avatar"
                              style={{ width: 44, height: 44 }}
                            />
                          ) : (
                            <div className="rank-avatar" style={{ width: 44, height: 44 }}>
                              {(eq.tag || eq.nombre).slice(0, 3).toUpperCase()}
                            </div>
                          )}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h3 className="card-title" style={{ fontSize: 18 }}>
                              {eq.nombre}
                            </h3>
                            <span className="tag">{eq.tag ? `[${eq.tag}]` : "ESCUADRA FACEIT"}</span>
                          </div>
                        </div>

                        {eq.jugadores && eq.jugadores.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 4 }}>
                            {eq.jugadores.slice(0, 6).map((m) => (
                              <span key={m.id} className="tag">
                                {m.nickname} {m.nivel ? `· L${m.nivel}` : ""}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="card-actions">
                          <button type="button" className="btn sm" onClick={() => openUrl(eq.url)}>
                            <span>FICHA EN FACEIT</span>
                            <IconExternal size={13} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ==================== PERFIL & INSIGNIAS ==================== */}
            {tab === "perfil" && (
              <>
                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">VANTS IDENTITY &amp; REPUTACIÓN</div>
                    <h1>PERFIL COMPETITIVO, BANNER E INSIGNIAS 3D</h1>
                  </div>
                  <div className="btn-row">
                    {viewingOtherPlayer && (
                      <button type="button" className="btn primary sm" onClick={() => void volverAMiPerfil()}>
                        <span>← VOLVER A MI CUENTA</span>
                      </button>
                    )}
                    <button type="button" className="btn sm" onClick={() => openInApp("https://vants.cc/perfil")}>
                      <span>EDITAR BANNER / VINCULAR CUENTAS</span>
                      <IconExternal size={13} />
                    </button>
                    {session && (
                      <button type="button" className="btn sm" onClick={handleLogout}>
                        <IconLogout size={14} />
                        <span>SALIR</span>
                      </button>
                    )}
                  </div>
                </div>

                {!session && !viewingOtherPlayer && (
                  <section className="auth-panel" aria-label="Acceso VANTS Identity">
                    <div>
                      <div className="eyebrow">ACCESO RÁPIDO SIN CONTRASEÑA</div>
                      <h2 className="card-title" style={{ fontSize: 22, marginBottom: 6 }}>
                        CONECTA TU CUENTA VANTS IDENTITY
                      </h2>
                      <p className="card-meta" style={{ marginBottom: 14 }}>
                        Recibe un código temporal de 6 dígitos en tu correo para sincronizar tu perfil competitivo, tu
                        banner personalizado y tus insignias desbloqueadas en PC y Android.
                      </p>
                      <div className="btn-row">
                        <input
                          id="auth-email-input"
                          type="email"
                          className="search-input plain"
                          placeholder="tu-correo@ejemplo.com"
                          value={otpEmail}
                          onChange={(e) => setOtpEmail(e.target.value)}
                          style={{ maxWidth: 260 }}
                        />
                        {!otpSent ? (
                          <button
                            id="auth-send-otp-btn"
                            type="button"
                            className="btn primary"
                            disabled={authBusy}
                            onClick={() => void handleSendOtp()}
                          >
                            <IconMail size={15} />
                            <span>{authBusy ? "ENVIANDO…" : "ENVIAR CÓDIGO"}</span>
                          </button>
                        ) : (
                          <>
                            <input
                              id="auth-otp-code-input"
                              type="text"
                              className="search-input plain mono"
                              placeholder="000000"
                              maxLength={6}
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value)}
                              style={{ width: 120 }}
                            />
                            <button
                              id="auth-verify-otp-btn"
                              type="button"
                              className="btn primary"
                              disabled={authBusy}
                              onClick={() => void handleVerifyOtp()}
                            >
                              <IconCheck size={15} />
                              <span>{authBusy ? "VALIDANDO…" : "VERIFICAR"}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="auth-divider">
                      <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                        OAUTH SINGLE SIGN-ON
                      </div>
                      <button type="button" className="btn" onClick={() => openInApp("https://vants.cc/entrar")}>
                        <IconUser size={15} />
                        <span>CONTINUAR CON GOOGLE / DISCORD</span>
                      </button>
                      <p className="card-meta" style={{ fontSize: 11.5 }}>
                        Sincronización instantánea con FACEIT CS2, Riot ID (VALORANT) y Epic Games (Fortnite).
                      </p>
                    </div>
                  </section>
                )}

                <section className="profile-banner">
                  <div
                    className="profile-banner-bg"
                    style={{
                      backgroundImage: `url(${perfilActivo?.banner || "./img/ui/hero-vants.jpg"})`,
                    }}
                  />
                  <div className="profile-banner-scrim" />
                  <div className="profile-banner-inner">
                    {perfilActivo?.avatar || (!viewingOtherPlayer && session?.user.picture) ? (
                      <img
                        src={perfilActivo?.avatar || session?.user.picture || ""}
                        alt="Avatar del jugador"
                        className="profile-avatar-lg"
                      />
                    ) : (
                      <div className="profile-avatar-lg">
                        {(perfilActivo?.nick || session?.user.name || "VG").slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <h2
                          style={{
                            margin: 0,
                            fontFamily: "var(--f-display)",
                            fontSize: 30,
                            lineHeight: 1,
                            textTransform: "uppercase",
                            fontWeight: 800,
                          }}
                        >
                          {perfilActivo?.nick || session?.user.name || "COMPETIDOR VANTS"}
                        </h2>
                        {perfilActivo?.sello && <span className="tag red">{perfilActivo.sello}</span>}
                        {perfilActivo?.fundador && <span className="tag gold">FUNDADOR VANTS</span>}
                        <span className="tag ok pro-tag-rango"><EmblemaRangoXp xp={currentXp} size={18} /> RANGO {rangoDeXp(currentXp).actual.nombre.toUpperCase()}</span>
                      </div>

                      <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--text-2)" }}>
                        {perfilActivo
                          ? `${perfilActivo.xp} XP acumulados · ${perfilActivo.insignias?.length || misInsignias.length} insignias activas`
                          : session?.user.email ||
                            "Inicia sesión o selecciona un jugador en el Ranking para inspeccionar su ficha completa."}
                      </p>

                      <div className="xp-track" title={rangoDeXp(currentXp).siguiente ? `Progreso a ${rangoDeXp(currentXp).siguiente!.nombre}` : "Rango máximo"}>
                        <div className="xp-fill" style={{ width: `${Math.max(6, Math.round(rangoDeXp(currentXp).progreso * 100))}%` }} />
                      </div>
                    </div>
                  </div>
                </section>

                <TarjetaRango xp={currentXp} />

                <div className="grid-cards">
                  <article className="card">
                    <div className="card-accent-top" style={{ background: "var(--orange)" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 className="card-title">COUNTER-STRIKE 2 · FACEIT</h3>
                      <span className={`tag ${perfilActivo?.faceit ? "ok" : ""}`}>
                        {perfilActivo?.faceit ? "VERIFICADO" : "PENDIENTE"}
                      </span>
                    </div>
                    {perfilActivo?.faceit ? (
                      <>
                        <p className="card-meta">
                          Nick oficial: <strong style={{ color: "var(--text)" }}>{perfilActivo.faceit.nick}</strong>
                        </p>
                        <div className="stat-mini-grid">
                          <div className="stat-mini-box">
                            <span>NIVEL</span>
                            <strong>{perfilActivo.faceit.nivel ?? "—"}</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>ELO</span>
                            <strong>{perfilActivo.faceit.elo ?? "—"}</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>WIN / K·D</span>
                            <strong>
                              {perfilActivo.faceit.winrate != null ? `${perfilActivo.faceit.winrate}%` : "—"} /{" "}
                              {perfilActivo.faceit.kd ?? "—"}
                            </strong>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="card-meta">Cuenta de FACEIT CS2 aún no vinculada en esta ficha.</p>
                    )}
                  </article>

                  <article className="card">
                    <div className="card-accent-top" style={{ background: "#ff4655" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 className="card-title">VALORANT · RIOT ID</h3>
                      <span className={`tag ${perfilActivo?.valorant?.riot ? "ok" : ""}`}>
                        {perfilActivo?.valorant?.riot ? "VERIFICADO" : "PENDIENTE"}
                      </span>
                    </div>
                    {perfilActivo?.valorant?.riot ? (
                      <>
                        <p className="card-meta">
                          Riot ID: <strong style={{ color: "var(--text)" }}>{perfilActivo.valorant.riot}</strong>
                        </p>
                        <div className="stat-mini-grid">
                          <div className="stat-mini-box">
                            <span>RANGO</span>
                            <strong>{perfilActivo.valorant.tier || "Unranked"}</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>PUNTOS RR</span>
                            <strong>{perfilActivo.valorant.rr ?? 0} RR</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>PICO</span>
                            <strong>{perfilActivo.valorant.pico || "—"}</strong>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="card-meta">Riot ID de VALORANT aún no vinculado en esta ficha.</p>
                    )}
                  </article>

                  <article className="card">
                    <div className="card-accent-top" style={{ background: "var(--cyan)" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 className="card-title">FORTNITE · EPIC GAMES</h3>
                      <span className={`tag ${perfilActivo?.fortnite?.nombre ? "ok" : ""}`}>
                        {perfilActivo?.fortnite?.nombre ? "VERIFICADO" : "PENDIENTE"}
                      </span>
                    </div>
                    {perfilActivo?.fortnite?.nombre ? (
                      <>
                        <p className="card-meta">
                          Epic ID: <strong style={{ color: "var(--text)" }}>{perfilActivo.fortnite.nombre}</strong>
                        </p>
                        <div className="stat-mini-grid">
                          <div className="stat-mini-box">
                            <span>VICTORIAS</span>
                            <strong>{perfilActivo.fortnite.stats?.victorias ?? 0}</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>K / D</span>
                            <strong>{perfilActivo.fortnite.stats?.kd ?? "—"}</strong>
                          </div>
                          <div className="stat-mini-box">
                            <span>PARTIDAS</span>
                            <strong>{perfilActivo.fortnite.stats?.partidas ?? "—"}</strong>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="card-meta">Cuenta de Epic Games aún no vinculada en esta ficha.</p>
                    )}
                  </article>
                </div>

                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">COLECCIÓN OFICIAL</div>
                    <h2>VITRINA DE INSIGNIAS VANTS ({misInsignias.length} DESBLOQUEADAS)</h2>
                  </div>
                  <div className="carbon-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={badgeFilter === "todas"}
                      className={`carbon-tab ${badgeFilter === "todas" ? "active" : ""}`}
                      onClick={() => setBadgeFilter("todas")}
                    >
                      CATÁLOGO ({catalogBadges.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={badgeFilter === "mias"}
                      className={`carbon-tab ${badgeFilter === "mias" ? "active" : ""}`}
                      onClick={() => setBadgeFilter("mias")}
                    >
                      DESBLOQUEADAS ({misInsignias.length})
                    </button>
                  </div>
                </div>

                <div className="badge-grid">
                  {visibleBadges.map((b) => {
                    const unlocked = misInsignias.includes(b.code);
                    return (
                      <div key={b.code} className={`badge-card ${unlocked ? "unlocked" : ""}`} role="button" tabIndex={0} onClick={() => setInsignia3d(b.code)} onKeyDown={(e) => e.key === "Enter" && setInsignia3d(b.code)} title="Ver en 3D">
                        <Emblema code={b.code} size={64} bloqueado={!unlocked} titulo={b.nombre} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                            <strong
                              style={{
                                fontFamily: "var(--f-display)",
                                fontSize: 16,
                                letterSpacing: "0.03em",
                                textTransform: "uppercase",
                              }}
                            >
                              {b.nombre}
                            </strong>
                            <span className="tag" style={{ color: unlocked ? b.color : "var(--muted)" }}>
                              {b.rareza.toUpperCase()}
                            </span>
                          </div>
                          <p className="card-meta" style={{ fontSize: 11.5, margin: "4px 0 6px" }}>
                            {b.descripcion}
                          </p>
                          <div
                            className="mono"
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: unlocked ? "var(--green)" : "var(--muted-2)",
                            }}
                          >
                            {unlocked ? "✓ DESBLOQUEADA" : `REQUISITO: ${b.requisito.toUpperCase()}`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {isPc && desktop && (
                  <section className="panel" style={{ marginTop: 22 }}>
                    <div className="panel-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <IconGear size={16} />
                        <strong>AJUSTES DE VANTS PC</strong>
                        <span className="tag">v{appVersion}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className="tag" style={{ color: launcherCfg?.protocolRegistered ? "var(--green)" : "var(--muted)" }}>
                          {launcherCfg?.protocolRegistered ? "PROTOCOLO vants:// ACTIVO" : "PROTOCOLO vants:// LISTO"}
                        </span>
                        {launcherCfg?.lastKnownGoodVersion && (
                          <span className="tag">ESTABLE: v{launcherCfg.lastKnownGoodVersion}</span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginTop: 12 }}>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "12px 14px",
                          borderRadius: 10,
                          border: "1px solid rgba(255,255,255,0.08)",
                          background: "rgba(255,255,255,0.02)",
                          cursor: "pointer",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>Minimizar a la bandeja al cerrar</div>
                          <div className="card-meta" style={{ fontSize: 11.5, marginTop: 2 }}>
                            Mantiene activos VANTS Shield y VANTS Clipper en segundo plano.
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={launcherCfg ? launcherCfg.minimizeToTray : true}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setLauncherCfg((prev) => (prev ? { ...prev, minimizeToTray: val } : { minimizeToTray: val, startWithWindows: false, protocolRegistered: false, lastKnownGoodVersion: appVersion, launches: 1 }));
                            void desktop.launcherState?.({ minimizeToTray: val }).then((st) => {
                              setLauncherCfg({
                                minimizeToTray: Boolean(st.minimizeToTray),
                                startWithWindows: Boolean(st.startWithWindows),
                                protocolRegistered: Boolean(st.protocolRegistered),
                                lastKnownGoodVersion: st.lastKnownGoodVersion || null,
                                launches: Number(st.launches || 0),
                              });
                              showToast(val ? "VANTS PC se minimizará a la bandeja al cerrar." : "Cerrar la ventana cerrará VANTS PC por completo.");
                            });
                          }}
                        />
                      </label>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "12px 14px",
                          borderRadius: 10,
                          border: "1px solid rgba(255,255,255,0.08)",
                          background: "rgba(255,255,255,0.02)",
                          cursor: "pointer",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>Iniciar con Windows</div>
                          <div className="card-meta" style={{ fontSize: 11.5, marginTop: 2 }}>
                            Arranca en silencio en la bandeja del sistema al encender el PC.
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(launcherCfg?.startWithWindows)}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setLauncherCfg((prev) => (prev ? { ...prev, startWithWindows: val } : { minimizeToTray: true, startWithWindows: val, protocolRegistered: false, lastKnownGoodVersion: appVersion, launches: 1 }));
                            void desktop.launcherState?.({ startWithWindows: val }).then((st) => {
                              setLauncherCfg({
                                minimizeToTray: Boolean(st.minimizeToTray),
                                startWithWindows: Boolean(st.startWithWindows),
                                protocolRegistered: Boolean(st.protocolRegistered),
                                lastKnownGoodVersion: st.lastKnownGoodVersion || null,
                                launches: Number(st.launches || 0),
                              });
                              showToast(val ? "Inicio automático con Windows activado." : "Inicio automático con Windows desactivado.");
                            });
                          }}
                        />
                      </label>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={checkingUpdates}
                          title={isStoreBuild ? "Las actualizaciones llegan desde Microsoft Store" : undefined}
                          onClick={() => {
                            if (isStoreBuild) {
                              showToast("Las actualizaciones llegan desde Microsoft Store.");
                              return;
                            }
                            setCheckingUpdates(true);
                            void desktop
                              .checkForUpdates()
                              .then((res) => {
                                if (res.store) {
                                  setIsStoreBuild(true);
                                  showToast("Las actualizaciones llegan desde Microsoft Store.");
                                } else if (!res.supported) showToast("Las actualizaciones automáticas solo corren en el instalador oficial.");
                                else if (res.error) showToast(`Error al buscar actualizaciones: ${res.error}`);
                                else if (res.latestVersion && res.latestVersion !== appVersion) showToast(`Actualización v${res.latestVersion} disponible.`);
                                else showToast(`VANTS PC v${appVersion} está al día.`);
                              })
                              .finally(() => setCheckingUpdates(false));
                          }}
                        >
                          <IconRefresh size={13} />
                          <span>{isStoreBuild ? "ACTUALIZACIONES: MICROSOFT STORE" : checkingUpdates ? "BUSCANDO…" : "BUSCAR ACTUALIZACIONES"}</span>
                        </button>
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => void desktop.quitApp?.()}
                        >
                          <IconLogout size={13} />
                          <span>SALIR POR COMPLETO</span>
                        </button>
                        <button type="button" className="btn sm" onClick={() => navigateTab("legal")}>
                          <IconShield size={13} />
                          <span>TÉRMINOS Y PRIVACIDAD</span>
                        </button>
                      </div>
                      <span className="card-meta" style={{ fontSize: 11 }}>
                        Instancia única · ID cc.vants.desktop{launcherCfg?.launches ? ` · ${launcherCfg.launches} inicios` : ""}
                      </span>
                    </div>
                  </section>
                )}
              </>
            )}

            {insignia3d && (
              <div className="pro-modal" role="dialog" aria-label={`Insignia ${insignia3d} en 3D`} onClick={() => setInsignia3d(null)}>
                <div className="pro-modal-caja" onClick={(e) => e.stopPropagation()}>
                  <VisorEmblema3D code={insignia3d} size={300} />
                  <div className="pro-modal-titulo">{(catalogBadges.find((x) => x.code === insignia3d)?.nombre || insignia3d).toUpperCase()}</div>
                  <p className="card-meta">{catalogBadges.find((x) => x.code === insignia3d)?.descripcion}</p>
                  <button type="button" className="btn sm" onClick={() => setInsignia3d(null)}>CERRAR</button>
                </div>
              </div>
            )}

            {/* ==================== PLANES & MEMBRESÍAS ==================== */}
            {tab === "planes" && (
              <>
                <section className="plans-hero">
                  <div className="plans-hero-text">
                    <div className="eyebrow">MEMBRESÍAS VANTS</div>
                    <h2>
                      Lleva tu experiencia <em>al siguiente nivel</em>
                    </h2>
                    <p>Planes exclusivos, insignias únicas y grandes beneficios.</p>
                  </div>
                  <div className="plans-hero-art">
                    <IconCrown size={76} />
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => openInApp("https://vants.cc/perfil/membresia")}
                    >
                      <IconCrown size={15} />
                      <span>GESTIONAR MI MEMBRESÍA</span>
                    </button>
                  </div>
                </section>

                <div className="plans-grid">
                  {PLANES_VANTS.map((plan) => (
                    <article key={plan.id} className={`plan-card ${plan.destacado ? "featured" : ""}`}>
                      {plan.destacado && <span className="plan-popular">MÁS POPULAR</span>}
                      <div className="plan-art" style={{ color: plan.color }}>
                        {plan.id === "pase" && <IconRocket size={34} />}
                        {plan.id === "pro" && <IconCrown size={34} />}
                        {plan.id === "creator" && <IconFilm size={34} />}
                        {plan.id === "socio" && <IconUsers size={34} />}
                      </div>
                      <h2 className="plan-name">{plan.nombre}</h2>
                      <p className="plan-sub">{plan.sub}</p>
                      <ul className="plan-list">
                        {plan.beneficios.map((b) => (
                          <li key={b}>
                            <IconCheck size={14} />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="pro-plan-precio" style={{ color: plan.color }}>{plan.precio}</div>
                      {plan.checkout ? (
                        <div className="pro-plan-botones">
                          {plan.checkout.map((c, i) => (
                            <button
                              key={c.period}
                              type="button"
                              className={`btn ${plan.destacado || i === 0 ? "primary" : ""} plan-btn`}
                              disabled={pagando !== null}
                              onClick={() => void pagarPlan(plan, c.period)}
                            >
                              <span>{pagando === plan.id + c.period ? "ABRIENDO PAGO SEGURO…" : c.label.toUpperCase()}</span>
                              <IconChevronRight size={14} />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="card-meta">La organización contacta directamente a los socios.</p>
                      )}
                    </article>
                  ))}
                </div>

                <div className="plans-extra">
                  <section className="plan-extra-card">
                    <div className="plan-extra-head">
                      <IconStar size={16} />
                      <span>BENEFICIOS DESTACADOS</span>
                    </div>
                    <div className="plan-benefits-grid">
                      <div>
                        <IconCrown size={22} />
                        <span>Insignias exclusivas</span>
                      </div>
                      <div>
                        <IconBolt size={22} />
                        <span>Acceso prioritario</span>
                      </div>
                      <div>
                        <IconTrophy size={22} />
                        <span>Torneos especiales</span>
                      </div>
                      <div>
                        <IconGamepad size={22} />
                        <span>Descuentos en la tienda</span>
                      </div>
                    </div>
                  </section>

                  <section className="plan-extra-card">
                    <div className="plan-extra-head">
                      <IconUser size={16} />
                      <span>TU MEMBRESÍA ACTUAL</span>
                    </div>
                    <div className="plan-mine">
                      <IconCrown size={26} />
                      <div>
                        <strong>{perfilActivo?.sello || "PLAN GRATUITO"}</strong>
                        <span>
                          {perfilActivo?.sello
                            ? "Sello activo en tu perfil VANTS."
                            : "Activa un plan y desbloquea sellos, Shorts SEO y 0% de comisión."}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`btn sm ${perfilActivo?.sello ? "" : "primary"}`}
                        onClick={() => openInApp("https://vants.cc/membresias")}
                      >
                        <span>{perfilActivo?.sello ? "GESTIONAR" : "VER PLANES"}</span>
                      </button>
                    </div>
                  </section>

                  <section className="plan-extra-card">
                    <div className="plan-extra-head">
                      <IconHeadset size={16} />
                      <span>¿TIENES DUDAS?</span>
                    </div>
                    <div className="plan-mine">
                      <IconHeadset size={26} />
                      <div>
                        <strong>Soporte VANTS</strong>
                        <span>Escríbenos a contacto@vants.cc y el equipo te responde.</span>
                      </div>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => openUrl("mailto:contacto@vants.cc")}
                      >
                        <span>IR A SOPORTE</span>
                      </button>
                    </div>
                  </section>
                </div>
              </>
            )}

            {/* ==================== VANTS IA ==================== */}
            {tab === "ia" && <VantsIA token={session?.token ?? null} contexto={contextoIA} ejecutar={ejecutarOrdenIA} />}

            {/* ==================== LEGAL Y PRIVACIDAD ==================== */}
            {tab === "legal" && (
              <section className="panel" data-testid="vants-legal-tab">
                <div className="panel-head" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                  <IconShield size={16} />
                  <strong>LEGAL Y PRIVACIDAD</strong>
                </div>
                <LegalPanel />
              </section>
            )}

            {/* ==================== VANTS SHIELD (PC) ==================== */}
            {tab === "shield" && isPc && (
              <>
                <div className="section-head">
                  <div className="section-head-titles">
                    <div className="eyebrow">INTEGRIDAD COMPETITIVA · CONSOLA PRIVADA</div>
                    <h1>CONSOLA DE VERIFICACIÓN VANTS SHIELD</h1>
                  </div>
                  <button type="button" className="btn primary" onClick={() => void runShield()} disabled={checkingShield}>
                    <IconRefresh size={14} />
                    <span>{checkingShield ? "ANALIZANDO ENTORNO…" : "EJECUTAR ANÁLISIS"}</span>
                  </button>
                </div>

                <section className="carbon-hero">
                  <div className="carbon-hero-inner" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
                    <div style={{ maxWidth: 620 }}>
                      <div className="eyebrow">DIAGNÓSTICO DE TORNEO · SIN DRIVERS DE KERNEL</div>
                      <h2
                        style={{
                          margin: "0 0 8px",
                          fontFamily: "var(--f-display)",
                          fontSize: 34,
                          lineHeight: 0.96,
                          textTransform: "uppercase",
                          color: shieldReport?.status === "flagged" ? "var(--red)" : "var(--green)",
                        }}
                      >
                        {!shieldReport
                          ? "PENDIENTE DE VERIFICACIÓN"
                          : shieldReport.status === "clean"
                            ? "ENTORNO LIMPIO · APTO PARA COMPETIR"
                            : "ALERTA · CIERRA LAS HERRAMIENTAS DETECTADAS"}
                      </h2>
                      <p style={{ margin: "0 0 16px", color: "var(--text-2)" }}>
                        Inspección ligera de sesión compatible con Microsoft Store y Windows 10/11 sin requerir permisos
                        de administrador. Comparte tu código SHA-256 con el árbitro del torneo.
                      </p>
                      {session && shieldReport && (
                        <button type="button" className="btn primary" onClick={() => void copyShieldProof()}>
                          <IconCopy size={15} />
                          <span>COPIAR COMPROBANTE ({shieldReport.code})</span>
                        </button>
                      )}
                    </div>
                    <img
                      src="./img/ui/shield-crest.jpg"
                      alt="VANTS Shield"
                      style={{ width: 150, height: 150, objectFit: "cover", mixBlendMode: "lighten" }}
                    />
                  </div>
                </section>

                {!session && (
                  <section className="pro-shield-privado">
                    <IconShield size={26} />
                    <div>
                      <strong>CONSOLA PRIVADA</strong>
                      <p className="card-meta">El detalle de anti-cheat, procesos auditados y tu firma de sesión solo se muestra con tu cuenta VANTS iniciada.</p>
                    </div>
                    <button type="button" className="btn primary sm" onClick={() => setTab("perfil")}>
                      <span>INICIAR SESIÓN</span>
                    </button>
                  </section>
                )}

                {session && (
                  <section className="panel shield-checkin" data-testid="shield-checkin" style={{ marginBottom: 16 }}>
                    <div className="panel-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <IconShield size={16} />
                        <strong>CHECK-IN DE TORNEO</strong>
                      </div>
                      <span className="tag" style={{ color: torneoShield ? "var(--green)" : "var(--muted)" }}>
                        {torneoShield ? "SHIELD ACTIVO" : "SHIELD EN PAUSA"}
                      </span>
                    </div>
                    {torneoShield ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
                        <p className="card-meta" style={{ margin: 0 }}>
                          Verificando tu equipo para <b>{torneoShield.nombre}</b> cada 30 segundos. Se detiene al terminar el
                          torneo, al cerrar sesión o al cerrar VANTS PC.
                        </p>
                        <button type="button" className="btn sm" onClick={() => { setTorneoShield(null); showToast("Check-in terminado: VANTS Shield en pausa."); }}>
                          <span>TERMINAR CHECK-IN</span>
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
                        <p className="card-meta" style={{ margin: 0 }}>
                          VANTS Shield solo envía datos durante un torneo. Al activarlo se envían a VANTS una huella cifrada de
                          tu equipo, el estado de los anti-cheats y las herramientas de trampas detectadas.{" "}
                          <button type="button" className="link-btn" onClick={() => navigateTab("legal")}>Ver qué se envía</button>
                        </p>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <select
                            value={torneoShieldSel}
                            onChange={(e) => setTorneoShieldSel(e.target.value)}
                            aria-label="Torneo para el check-in"
                            style={{ flex: "1 1 240px", minWidth: 0, padding: "8px 10px", borderRadius: 8, background: "var(--carbon-2)", color: "var(--text)", border: "1px solid var(--line)" }}
                          >
                            <option value="">Elige tu torneo…</option>
                            {torneos
                              .filter((t) => t.estado === "upcoming" || t.estado === "ongoing")
                              .map((t) => (
                                <option key={t.slug} value={t.slug}>
                                  {t.nombre}{t.estado === "ongoing" ? " · en juego" : ""}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            className="btn primary sm"
                            disabled={!torneoShieldSel}
                            onClick={() => {
                              const t = torneos.find((x) => x.slug === torneoShieldSel);
                              if (!t) return;
                              setTorneoShield({ slug: t.slug, nombre: t.nombre });
                              showToast(`VANTS Shield activo para ${t.nombre}.`);
                            }}
                          >
                            <span>ACTIVAR SHIELD</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {session && shieldReport?.antiCheats && (
                  <section className="pro-ac-tabla" aria-label="Estado de los anti-cheat oficiales">
                    <div className="pro-ac-cab">
                      <h3 className="card-title">ANTI-CHEAT OFICIALES · ESTADO EN ESTE PC</h3>
                      <span className="card-meta">Servicios y controladores de Windows consultados en tiempo real</span>
                    </div>
                    {shieldReport.antiCheats.map((ac) => (
                      <div key={ac.id} className={`pro-ac-fila ${ac.estado}`}>
                        <span className="pro-ac-punto" />
                        <div className="pro-ac-nombre">
                          <strong>{ac.name}</strong>
                          <span>{ac.juegos.join(" · ")}</span>
                        </div>
                        <div className="pro-ac-servicios mono">
                          {Object.entries(ac.servicios).map(([svc, st]) => (
                            <span key={svc} className={`pro-ac-svc ${st}`}>{svc}: {st === "running" ? "en ejecución" : st === "stopped" ? "detenido" : st === "missing" ? "no instalado" : "—"}</span>
                          ))}
                        </div>
                        <span className={`tag ${ac.estado === "activo" ? "ok" : ac.estado === "instalado" ? "gold" : ""}`}>
                          {ac.estado === "activo" ? "✓ ACTIVO" : ac.estado === "instalado" ? "INSTALADO · DETENIDO" : ac.estado === "no_instalado" ? "NO INSTALADO" : "SIN DATOS"}
                        </span>
                      </div>
                    ))}
                    <p className="card-meta" style={{ marginTop: 8 }}>
                      Vanguard y Javelin se cargan al iniciar Windows o el juego; FACEIT AC debe estar abierto antes de entrar a una partida de FACEIT.
                    </p>
                  </section>
                )}

                {session && shieldReport && (
                  <div className="grid-cards">
                    <article className="card">
                      <div className="card-accent-top" style={{ background: "var(--green)" }} />
                      <h3 className="card-title">FIRMA SHA-256 DE SESIÓN</h3>
                      <div
                        className="mono"
                        style={{
                          padding: "10px 12px",
                          borderRadius: 8,
                          background: "var(--carbon-0)",
                          border: "1px solid var(--line)",
                          fontSize: 13,
                          color: "var(--text)",
                        }}
                      >
                        {shieldReport.code}
                      </div>
                      <p className="card-meta mono">
                        {new Date(shieldReport.checkedAt).toLocaleString("es-ES")} · VANTS PC v{shieldReport.appVersion}
                      </p>
                    </article>

                    <article className="card">
                      <div className="card-accent-top" style={{ background: "var(--cyan)" }} />
                      <h3 className="card-title">ANTI-CHEATS OFICIALES ACTIVOS</h3>
                      {shieldReport.activeAntiCheats.length ? (
                        <div className="btn-row">
                          {shieldReport.activeAntiCheats.map((ac) => (
                            <span key={ac.id} className="tag ok">
                              ✓ {ac.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="card-meta">
                          Ningún anti-cheat externo en ejecución ahora (Riot Vanguard, FACEIT AC o Easy Anti-Cheat se
                          detectan automáticamente al abrir el juego).
                        </p>
                      )}
                    </article>

                    <article className="card">
                      <div
                        className="card-accent-top"
                        style={{ background: shieldReport.flaggedTools.length === 0 ? "var(--green)" : "var(--red)" }}
                      />
                      <h3 className="card-title">PROCESOS AUDITADOS ({shieldReport.processCount})</h3>
                      {shieldReport.flaggedTools.length === 0 ? (
                        <p className="card-meta" style={{ color: "var(--green)" }}>
                          ✓ Cero debuggers, inyectores DLL o editores de memoria activos en tu sesión.
                        </p>
                      ) : (
                        shieldReport.flaggedTools.map((f) => (
                          <p key={f.process} className="card-meta" style={{ color: "var(--red)" }}>
                            ⚠ {f.label} ({f.process}) — ciérralo y ejecuta nuevamente el análisis.
                          </p>
                        ))
                      )}
                    </article>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* ── Navegación Inferior Nativa Android ── */}
      <nav className="vants-bottom-nav" aria-label="Navegación inferior móvil">
        {mobileBottomNav.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`bottom-btn ${tab === item.id ? "active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
