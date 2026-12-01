export type BanterPlatform = "web" | "desktop-electron";

export interface ClipperPrefs { autoIniciar: boolean; modo: "instant-replay" | "valorant" | "open"; detenerAlSalir: boolean; notificarClips: boolean }
export interface ClipperClip { nombre: string; ruta: string; bytes: number; fecha: number; tipo: "instant-replay" | "vertical" | "montaje" | "clipper"; origen: "clipper" }
export interface ClipperEvento { tipo: string; fecha: number; nombre?: string; ruta?: string; orden?: string; error?: string }

declare global {
  interface Window {
    banterDesktop?: {
      platform: "desktop-electron";
      resurfaceCmp: () => Promise<void>;
      setAdFree: (adFree: boolean) => Promise<void>;
      getAppVersion: () => Promise<string>;
      checkForUpdates?: () => Promise<{ supported: boolean; currentVersion?: string; latestVersion?: string; error?: string }>;
      installUpdate?: () => Promise<void>;
      onUpdateStatus?: (cb: (status: Record<string, unknown>) => void) => () => void;
      scanCortexClips?: () => Promise<{
        folders: string[];
        clips: Array<{ name: string; game: string; path: string; sizeMb: number; mtimeMs: number }>;
      }>;
      clipperStatus?: () => Promise<{
        installed: boolean; incluido?: boolean; versionIncluida?: string | null; exePath: string | null; running: boolean; medalLocalActive: boolean;
        puente?: { conectado: boolean; version: string | null; instantReplay: { activo: boolean; hotkey: string | null; duracionSeg: number | null }; ultimoClip: { nombre: string; ruta: string; fecha: number } | null };
        prefs?: ClipperPrefs;
      }>;
      clipperLaunch?: (mode?: 'instant-replay' | 'valorant' | 'chequeo' | 'open') => Promise<{ ok: boolean; mode?: string; pid?: number | null; error?: string; yaEnMarcha?: boolean }>;
      // Puente local con VANTS Clipper (%LOCALAPPDATA%\VANTSGAMES\puente)
      clipperOrden?: (orden: 'guardar_replay' | 'detener') => Promise<{ ok: boolean; error?: string }>;
      clipperClips?: () => Promise<ClipperClip[]>;
      clipperPrefs?: (cambios?: Partial<ClipperPrefs> | null) => Promise<ClipperPrefs>;
      onClipperEvento?: (listener: (ev: ClipperEvento) => void) => () => void;
      openClipFile?: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
      revealClipFolder?: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
      clipperStop?: () => Promise<{ ok: boolean }>;
      clipperInstall?: () => Promise<{ ok: boolean; exePath?: string | null; version?: string; error?: string }>;
    };
  }
}

export function detectPlatform(): BanterPlatform {
  if (typeof window === "undefined") return "web";
  if (window.banterDesktop?.platform === "desktop-electron") {
    return "desktop-electron";
  }
  return "web";
}

export function platformLabel(platform: BanterPlatform): string {
  switch (platform) {
    case "desktop-electron":
      return "Escritorio (Electron)";
    default:
      return "Web";
  }
}
