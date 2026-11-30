// Cliente ligero de catálogo IGDB para VANTS PC Desktop Launcher
// Consume exclusivamente la API central cacheada en int.vants.cc (cero credenciales en cliente).

export type IgdbImageSize = "t_thumb" | "t_cover_big" | "t_720p" | "t_1080p";

export interface IgdbGame {
  igdb_id: number;
  name: string;
  slug: string;
  cover_image_id: string | null;
  cover_url: string | null;
  thumb_url: string | null;
  banner_url: string | null;
  platforms: string[];
  genres: string[];
  first_release_date: number | null;
  updated_at: number;
}

const INT_BASE = (import.meta.env.VITE_VANTS_INT_URL || "https://int.vants.cc").replace(/\/+$/, "");

export async function searchDesktopIgdbGames(
  query: string,
  limit = 10,
  size: IgdbImageSize = "t_cover_big",
): Promise<IgdbGame[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({ q, limit: String(limit), size });
  const res = await fetch(`${INT_BASE}/api/igdb/search?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { ok?: boolean; games?: IgdbGame[] };
  return Array.isArray(data.games) ? data.games : [];
}

export async function getDesktopIgdbGame(
  igdbId: number,
  size: IgdbImageSize = "t_1080p",
): Promise<IgdbGame | null> {
  if (!Number.isInteger(igdbId) || igdbId <= 0) return null;
  const res = await fetch(`${INT_BASE}/api/igdb/game/${igdbId}?size=${encodeURIComponent(size)}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { ok?: boolean; game?: IgdbGame };
  return data.game ?? null;
}
