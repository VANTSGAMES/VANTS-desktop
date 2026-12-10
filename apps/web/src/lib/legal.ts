/**
 * Términos, privacidad, EULA y aviso de VANTS PC.
 * Términos, Privacidad y EULA son copia literal de vants.cc (vantsgames-web,
 * client/src/content/*.html). Si cambian en la web, copiar los .html a src/content y
 * subir LEGAL_VERSION: el launcher volverá a pedir la aceptación.
 * DATOS_PC resume la sección 05 de la Política de privacidad ("VANTS PC en tu equipo").
 */

/** Fecha de "Última actualización" de los textos de vants.cc (client/src/pages/Legal.tsx). */
export const LEGAL_VERSION = "2026-12-09";
export const LEGAL_FECHA_TEXTO = "9 de diciembre de 2026";

/** Documentos de vants.cc copiados en src/content. */
export type DocWeb = "terminos" | "privacidad" | "eula";
export type DocLegal = DocWeb | "pc";

export const LEGAL_URLS: Record<DocWeb, string> = {
  terminos: "https://vants.cc/terminos",
  privacidad: "https://vants.cc/privacidad",
  eula: "https://vants.cc/eula",
};

/** Soporte de cuenta, privacidad y solicitudes de derechos (Política de privacidad §13). */
export const LEGAL_CONTACTO = "soporte@vants.cc";

export const TITULO_DOC: Record<DocLegal, string> = {
  terminos: "Términos de servicio",
  privacidad: "Política de privacidad",
  eula: "Licencia (EULA)",
  pc: "VANTS PC en tu equipo",
};

/** Ruta interna de vants.cc ("/terminos") → documento, o null si no es un documento legal. */
export function docDeRuta(href: string): DocWeb | null {
  const ruta = href.replace(/^https:\/\/vants\.cc/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  return ruta === "/terminos" || ruta === "/privacidad" || ruta === "/eula" ? (ruta.slice(1) as DocWeb) : null;
}

const CLAVE_ACEPTACION = "vants.legal.aceptado.v1";

interface AlmacenSimple {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export interface AceptacionLegal {
  version: string;
  fecha: string;
}

/** Aceptación guardada en este equipo, o null si no hay ninguna legible. */
export function leerAceptacion(almacen: AlmacenSimple): AceptacionLegal | null {
  try {
    const raw = almacen.getItem(CLAVE_ACEPTACION);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<AceptacionLegal>;
    if (typeof d.version !== "string" || typeof d.fecha !== "string") return null;
    return { version: d.version, fecha: d.fecha };
  } catch {
    return null;
  }
}

/** true si en este equipo ya se aceptó la versión vigente de los textos. */
export function legalAceptado(almacen: AlmacenSimple, version: string = LEGAL_VERSION): boolean {
  return leerAceptacion(almacen)?.version === version;
}

export function registrarAceptacion(
  almacen: AlmacenSimple,
  ahora: Date = new Date(),
  version: string = LEGAL_VERSION,
): AceptacionLegal {
  const a = { version, fecha: ahora.toISOString() };
  try {
    almacen.setItem(CLAVE_ACEPTACION, JSON.stringify(a));
  } catch {
    /* almacenamiento lleno o bloqueado: se volverá a preguntar en el próximo arranque */
  }
  return a;
}

export interface PuntoDatosPc {
  id: string;
  titulo: string;
  /** Qué lee VANTS PC del equipo (hardware o software). */
  lee: string;
  /** Qué sale del equipo y a dónde. "Nada" si es solo local. */
  sale: string;
  /** Cuándo ocurre y cómo se controla. */
  control: string;
}

/**
 * Qué hardware y software de tu PC usa VANTS PC. Mantener en sincronía con apps/desktop
 * (shieldHeartbeat.js, antiCheat.js, main.js, clipperBridge.js, nubeClips.js, vozClip.js).
 */
export const DATOS_PC: PuntoDatosPc[] = [
  {
    id: "hwid",
    titulo: "Identificador del equipo (VANTS Shield)",
    lee: "Nombre del equipo, sistema operativo, arquitectura, modelo de CPU y nombre de usuario de Windows.",
    sale: "Solo una huella cifrada (SHA-256) de esos datos, nunca los valores en claro, a int.vants.cc junto a tu sesión y el torneo. Sirve para detectar cuentas compartidas o multicuenta en el torneo.",
    control: "Solo durante el check-in de un torneo que activas en la pestaña VANTS Shield, cada 30 segundos. Se detiene al terminar el check-in o el torneo, al cerrar sesión o al cerrar VANTS PC.",
  },
  {
    id: "antitrampas",
    titulo: "Procesos y servicios antitrampas",
    lee: "La lista de procesos en ejecución y el estado de los servicios de Riot Vanguard, FACEIT Anti-Cheat, Easy Anti-Cheat, BattlEye y EA Javelin.",
    sale: "La lista de procesos no sale de tu PC. Solo durante el check-in de un torneo se envían indicadores de activado/desactivado de cada antitrampas, la categoría de herramientas prohibidas detectadas (por ejemplo depuradores o inyectores de DLL), tu nick y el torneo.",
    control: "La comprobación local se hace al abrir VANTS PC y con «Ejecutar análisis»; su resultado solo se ve en la pestaña VANTS Shield. El envío, solo con el check-in de torneo activo.",
  },
  {
    id: "clips",
    titulo: "Clips de vídeo",
    lee: "Nombre, tamaño y fecha de los vídeos de tus carpetas de clips (Vídeos de VALORANT, CS2, Fortnite y Capturas, Razer Cortex y VANTS Clipper), y fotogramas para las miniaturas.",
    sale: "Nada, salvo que subas un clip: entonces el vídeo, su miniatura y el título van a clips.vants.cc. Los clips subidos se ven en la comunidad, salvo que desactives «Visibles en la comunidad».",
    control: "La subida es manual (botón de nube) o automática si activas «Subida automática», que viene desactivada.",
  },
  {
    id: "youtube",
    titulo: "Publicación en YouTube",
    lee: "El clip que ya subiste a la nube de VANTS.",
    sale: "El clip, título, descripción y visibilidad, publicados en tu canal desde int.vants.cc con la cuenta de Google que conectes.",
    control: "Solo si conectas YouTube y lo pides, o si activas la publicación automática (desactivada por defecto).",
  },
  {
    id: "voz",
    titulo: "Micrófono (comando «saca clip»)",
    lee: "El audio del micrófono predeterminado, con el reconocimiento de voz de Windows, y el nombre de la aplicación en primer plano para saber si estás jugando.",
    sale: "Nada. El audio se procesa en tu PC y no se graba ni se envía.",
    control: "Desactivado por defecto. Se activa en Clips → Automatización o pidiéndoselo a VANTS IA.",
  },
  {
    id: "clipper",
    titulo: "Captura de pantalla (VANTS Clipper)",
    lee: "La imagen y el sonido del juego para el Instant Replay.",
    sale: "Nada: los clips se guardan en tu PC.",
    control: "Solo cuando inicias VANTS Clipper, o al abrir VANTS PC si activas su inicio automático (desactivado por defecto).",
  },
  {
    id: "cuenta",
    titulo: "Cuenta y sesión",
    lee: "El correo que escribes para recibir el código de acceso.",
    sale: "El correo, a vants.cc para enviarte el código. La sesión se guarda en este equipo y se usa con los servicios de vants.cc.",
    control: "Opcional: puedes explorar como invitado. Cerrar sesión borra la sesión de este equipo.",
  },
  {
    id: "ia",
    titulo: "VANTS IA",
    lee: "Tu mensaje y el estado del launcher: pestaña, rango, número de clips, estado de Clipper, voz y Shield.",
    sale: "Ese mensaje, los últimos turnos de la conversación y el estado del launcher, a vants.cc.",
    control: "Solo cuando escribes o hablas con VANTS IA.",
  },
  {
    id: "actualizaciones",
    titulo: "Actualizaciones",
    lee: "La versión instalada de VANTS PC.",
    sale: "Una consulta a GitHub (repositorio de publicaciones de VANTS), que ve tu IP y tu versión. La versión de Microsoft Store no la hace: se actualiza desde la Store.",
    control: "Al abrir VANTS PC y cada 4 horas; la actualización se instala al cerrar la app. En la versión de Microsoft Store, las actualizaciones las gestiona la Store.",
  },
];

/** Lo que VANTS PC no hace en tu equipo. */
export const NO_HACE_PC: string[] = [
  "No lee tus documentos ni archivos fuera de las carpetas de clips.",
  "No incluye telemetría, analítica, informes de fallos ni publicidad.",
  "No graba pantalla, audio ni micrófono si no activas VANTS Clipper o el comando de voz.",
  "No vende tus datos ni los usa para perfilarte con publicidad de terceros.",
];
