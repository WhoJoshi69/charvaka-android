const TMDB_KEY = "a7525f704e9c6418db95e0ab25c08188";
const BASE = "https://api.themoviedb.org/3";

export const IMG = (path: string | null | undefined, size = "w500") =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export async function tmdb<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set("api_key", TMDB_KEY);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`TMDB request failed (${res.status})`);
  return (await res.json()) as T;
}

export type MediaKind = "movie" | "tv";

export type TmdbItem = {
  id: number;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: string;
  genre_ids?: number[];
  profile_path?: string | null;
  known_for_department?: string;
};

export type Paged<T> = { page: number; results: T[]; total_pages: number; total_results: number };

export const titleOf = (i: TmdbItem) => i.title ?? i.name ?? "Untitled";
export const dateOf = (i: TmdbItem) => i.release_date ?? i.first_air_date ?? "";
export const yearOf = (i: TmdbItem) => {
  const d = dateOf(i);
  return d ? Number(d.slice(0, 4)) : null;
};

export const kindOf = (i: TmdbItem, fallback: MediaKind = "movie"): MediaKind =>
  i.media_type === "tv" || i.first_air_date ? "tv" : i.media_type === "movie" ? "movie" : fallback;

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export const feeds = {
  trending: () => tmdb<Paged<TmdbItem>>("/trending/all/week"),
  popularMovies: () => tmdb<Paged<TmdbItem>>("/movie/popular"),
  inTheatres: () =>
    tmdb<Paged<TmdbItem>>("/movie/now_playing", { region: "US" }),
  comingSoon: () =>
    tmdb<Paged<TmdbItem>>("/discover/movie", {
      sort_by: "popularity.desc",
      "primary_release_date.gte": plusDays(1),
      "primary_release_date.lte": plusDays(120),
      with_release_type: "2|3",
    }),
  topRatedMovies: () => tmdb<Paged<TmdbItem>>("/movie/top_rated"),
  popularTv: () => tmdb<Paged<TmdbItem>>("/tv/popular"),
  onTheAir: () => tmdb<Paged<TmdbItem>>("/tv/on_the_air"),
  airingToday: () => tmdb<Paged<TmdbItem>>("/tv/airing_today", { "air_date.gte": today() }),
  topRatedTv: () => tmdb<Paged<TmdbItem>>("/tv/top_rated"),
};

export type CollectionSummary = {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
};

export type MovieDetails = TmdbItem & {
  runtime?: number;
  status?: string;
  tagline?: string;
  budget?: number;
  revenue?: number;
  imdb_id?: string | null;
  homepage?: string | null;
  genres?: { id: number; name: string }[];
  production_companies?: { id: number; name: string; logo_path: string | null }[];
  belongs_to_collection?: CollectionSummary | null;
  credits?: {
    cast: { id: number; name: string; character: string; profile_path: string | null }[];
    crew: { id: number; name: string; job: string; department?: string; profile_path?: string | null }[];
  };
  videos?: { results: { id: string; key: string; site: string; type: string; name: string }[] };
  recommendations?: Paged<TmdbItem>;
  external_ids?: { imdb_id?: string | null };
  "watch/providers"?: {
    results?: Record<string, { link?: string; flatrate?: { provider_id: number; provider_name: string; logo_path: string }[] }>;
  };
  images?: {
    logos: { file_path: string; iso_639_1: string | null; width: number; height: number }[];
  };
};

export type TvDetails = MovieDetails & {
  number_of_seasons?: number;
  number_of_episodes?: number;
  episode_run_time?: number[];
  created_by?: { id: number; name: string; profile_path?: string | null }[];
  seasons?: {
    id: number;
    season_number: number;
    name: string;
    episode_count: number;
    air_date: string | null;
    poster_path: string | null;
    overview?: string;
    vote_average?: number;
  }[];
  aggregate_credits?: {
    cast: {
      id: number;
      name: string;
      profile_path: string | null;
      roles?: { character: string; episode_count?: number }[];
      total_episode_count?: number;
    }[];
    crew?: {
      id: number;
      name: string;
      profile_path: string | null;
      department?: string;
      jobs?: { job: string; episode_count?: number }[];
    }[];
  };
};

export type SeasonDetails = {
  id: number;
  name: string;
  season_number: number;
  overview?: string;
  poster_path?: string | null;
  air_date?: string | null;
  episodes: {
    id: number;
    name: string;
    overview: string;
    episode_number: number;
    season_number: number;
    air_date: string | null;
    still_path: string | null;
    runtime?: number | null;
    vote_average?: number;
  }[];
};

export const getMovie = (id: number) =>
  tmdb<MovieDetails>(`/movie/${id}`, {
    append_to_response: "credits,videos,recommendations,external_ids,watch/providers,images",
    include_image_language: "en,null",
  });

export const getTv = (id: number) =>
  tmdb<TvDetails>(`/tv/${id}`, {
    append_to_response: "aggregate_credits,videos,recommendations,external_ids,watch/providers,images",
    include_image_language: "en,null",
  });

export const pickLogo = (images: MovieDetails["images"]) => {
  const logos = images?.logos ?? [];
  return logos.find((l) => l.iso_639_1 === "en") ?? logos.find((l) => l.iso_639_1 === null) ?? logos[0];
};

export const getSeason = (id: number, season: number) =>
  tmdb<SeasonDetails>(`/tv/${id}/season/${season}`);

export type CollectionDetails = CollectionSummary & {
  overview?: string;
  parts: TmdbItem[];
};

export const getCollection = (id: number) => tmdb<CollectionDetails>(`/collection/${id}`);

export type PersonCreditItem = TmdbItem & {
  character?: string;
  job?: string;
  department?: string;
};

export type PersonDetails = {
  id: number;
  name: string;
  biography?: string;
  birthday?: string | null;
  deathday?: string | null;
  place_of_birth?: string | null;
  known_for_department?: string;
  profile_path?: string | null;
  external_ids?: { imdb_id?: string | null };
  combined_credits?: {
    cast: PersonCreditItem[];
    crew: PersonCreditItem[];
  };
};

export const getPerson = (id: number) =>
  tmdb<PersonDetails>(`/person/${id}`, {
    append_to_response: "combined_credits,external_ids",
  });

export const searchMulti = (query: string, page = 1) =>
  tmdb<Paged<TmdbItem>>("/search/multi", { query, page, include_adult: "false" });

export type SearchScope = "multi" | "movie" | "tv" | "person";

/** One page of search results; single-type endpoints don't return media_type, so it's filled in. */
export const searchPage = async (scope: SearchScope, query: string, page: number) => {
  if (scope === "multi") return searchMulti(query, page);
  const res = await tmdb<Paged<TmdbItem>>(`/search/${scope}`, { query, page, include_adult: "false" });
  return { ...res, results: res.results.map((r) => ({ ...r, media_type: scope })) };
};

export const runtimeLabel = (m?: number | null) => {
  if (!m) return null;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return h ? `${h}h ${min}m` : `${min}m`;
};
