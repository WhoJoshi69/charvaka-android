// Franchises come from seriesgraph.com's public JSON API (the same source as the web app).
// React Native has no CORS restrictions, so the app calls it directly instead of via a server.
const BASE = "https://seriesgraph.com/api/collections";
const HEADERS = { Referer: "https://seriesgraph.com/franchises", Accept: "application/json" };

export type FranchisePart = {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  media_type: "movie" | "tv";
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
};

export type Franchise = {
  id: number | string;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  parts: FranchisePart[];
};

export type FranchisesPage = { results: Franchise[]; page: number; total_pages: number; total_results: number };

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Franchises request failed (${res.status})`);
  return (await res.json()) as T;
}

export const getFeaturedFranchises = (page: number) => get<FranchisesPage>(`${BASE}/featured?page=${page}`);
export const getFranchise = (id: number | string) => get<Franchise>(`${BASE}/${id}`);

export const partDate = (p: FranchisePart) => p.release_date ?? p.first_air_date ?? "";
