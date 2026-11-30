export type BanterPlatform = "web" | "desktop-electron";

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
      clipperStatus?: () => Promise<{ installed: boolean; exePath: string | null; running: boolean; medalLocalActive: boolean }>;
      clipperLaunch?: (mode?: 'instant-replay' | 'valorant' | 'chequeo' | 'open') => Promise<{ ok: boolean; mode?: string; pid?: number | null; error?: string }>;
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
