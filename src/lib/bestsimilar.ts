import { kindOf, searchMulti, titleOf, yearOf, type MediaKind, type TmdbItem } from "@/lib/tmdb";

/**
 * bestsimilar.com scraping, ported from the web app's bestsimilar.server.ts. The phone talks to the
 * site directly (no CORS on native), and each scraped page is matched to TMDB before it is returned,
 * so the grids only ever hold real TMDB titles.
 */
const BASE = "https://bestsimilar.com";
const HEADERS = {
  Referer: `${BASE}/tag`,
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36",
  "X-Requested-With": "XMLHttpRequest",
};

export type SiteSuggestion = {
  key: string;
  kind: "movie" | "tag";
  label: string;
  slug: string;
  subtitle: string;
};

const slugFromUrl = (url: string) => url.replace(/^\/(tag|movies)\//, "");
export const stripYear = (label: string) => label.replace(/\s*\(\d{4}\)\s*$/, "");

/** Titles and themes matching what the user typed. */
export async function autocompleteSite(term: string): Promise<SiteSuggestion[]> {
  if (term.trim().length < 2) return [];
  const res = await fetch(`${BASE}/site/autocomplete?term=${encodeURIComponent(term)}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`Autocomplete failed (${res.status})`);
  const data = (await res.json()) as {
    movie?: { id: number | string; label: string; url: string; serial: number | string }[];
    tag?: { id: number | string; label: string; url: string; movie_num: number | string }[];
  };
  return [
    ...(data.tag ?? []).map((t) => ({
      key: `tag-${t.id}`,
      kind: "tag" as const,
      label: decodeEntities(t.label),
      slug: slugFromUrl(t.url),
      subtitle: `${Number(t.movie_num).toLocaleString()} titles`,
    })),
    ...(data.movie ?? []).map((m) => ({
      key: `movie-${m.id}`,
      kind: "movie" as const,
      label: decodeEntities(m.label),
      slug: slugFromUrl(m.url),
      subtitle: String(m.serial) === "1" ? "TV series" : "Movie",
    })),
  ];
}

type SiteTitle = { title: string; year: string | null };

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function parseItems(html: string): SiteTitle[] {
  const out: SiteTitle[] = [];
  const itemRe =
    /<div class="item item-small item-movie clearfix" data-id="\d+">([\s\S]*?)(?=<div class="item item-small item-movie clearfix"|<div id="yw1" class="pagination"|$)/g;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(html))) {
    const raw = m[1]?.match(/<a class="name"[^>]*>([^<]*)<\/a>/)?.[1];
    if (!raw) continue;
    const name = decodeEntities(raw).trim();
    const year = name.match(/\((\d{4})\)\s*$/)?.[1] ?? null;
    out.push({ title: stripYear(name), year });
  }
  return out;
}

const pageTitle = (html: string) => {
  const raw = html.match(/<title>([^<]*)<\/title>/)?.[1];
  return raw ? decodeEntities(raw).replace(/\s*\|.*$/, "").trim() : "";
};

const maxPage = (html: string) => {
  const nums = [...html.matchAll(/[?&]page=(\d+)/g)].map((p) => Number(p[1]));
  return nums.length ? Math.max(...nums) : 1;
};

async function getHtml(url: string, referer: string) {
  const res = await fetch(url, { headers: { ...HEADERS, Referer: referer } });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.text();
}

// ---- TMDB matching ----

export type AiItem = TmdbItem & { kind: MediaKind };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

async function resolveOne({ title, year }: SiteTitle): Promise<AiItem | null> {
  try {
    const results = (await searchMulti(title)).results.filter(
      (r) => r.media_type === "movie" || r.media_type === "tv",
    );
    const sameYear = (r: TmdbItem) => year != null && String(yearOf(r)) === year;
    const sameName = (r: TmdbItem) => norm(titleOf(r)) === norm(title);
    const match =
      results.find((r) => sameName(r) && sameYear(r)) ??
      results.find(sameYear) ??
      results.find(sameName) ??
      results[0];
    return match ? { ...match, kind: kindOf(match) } : null;
  } catch {
    return null;
  }
}

async function resolveAll(titles: SiteTitle[]): Promise<AiItem[]> {
  const out: (AiItem | null)[] = new Array(titles.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < titles.length) {
      const i = next++;
      out[i] = await resolveOne(titles[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, titles.length) }, worker));
  return out.filter((x): x is AiItem => !!x);
}

// ---- Pages ----

export type AiPage = { title: string; items: AiItem[]; page: number; hasMore: boolean };

/** One page of a theme/trope ("tag"), matched to TMDB. */
export async function getTagPage(slug: string, page: number): Promise<AiPage> {
  const url = page > 1 ? `${BASE}/tag/${slug}?page=${page}` : `${BASE}/tag/${slug}`;
  const html = await getHtml(url, `${BASE}/tag`);
  const titles = parseItems(html);
  return {
    title: pageTitle(html),
    items: await resolveAll(titles),
    page,
    hasMore: titles.length > 0 && page < maxPage(html),
  };
}

/** One page of titles similar to a bestsimilar movie/show, matched to TMDB. */
export async function getSimilarPage(slug: string, page: number): Promise<AiPage> {
  const referer = `${BASE}/movies/${slug}`;
  let html: string;
  if (page <= 1) {
    html = await getHtml(referer, `${BASE}/movies`);
  } else {
    const id = slug.match(/^(\d+)/)?.[1];
    if (!id) throw new Error("Couldn't read the title id");
    html = await getHtml(`${BASE}/movies/rel?id=${id}&order=0&page=${page}`, referer);
  }
  const titles = parseItems(html);
  return { title: "", items: await resolveAll(titles), page, hasMore: titles.length > 0 };
}

/** Finds the bestsimilar page for a TMDB title, for the "AI picks" button on detail pages. */
export async function findSiteSlug(item: TmdbItem, kind: MediaKind): Promise<string | null> {
  const name = titleOf(item);
  const year = yearOf(item);
  const movies = (await autocompleteSite(name)).filter((s) => s.kind === "movie");
  const wantTv = kind === "tv";
  const isTv = (s: SiteSuggestion) => s.subtitle === "TV series";
  const yearOfLabel = (s: SiteSuggestion) => s.label.match(/\((\d{4})\)\s*$/)?.[1];
  const sameName = (s: SiteSuggestion) => norm(stripYear(s.label)) === norm(name);
  const hit =
    movies.find((s) => sameName(s) && isTv(s) === wantTv && (!year || yearOfLabel(s) === String(year))) ??
    movies.find((s) => sameName(s) && isTv(s) === wantTv) ??
    movies.find((s) => isTv(s) === wantTv && year != null && yearOfLabel(s) === String(year));
  return hit?.slug ?? null;
}

/** Hand-picked starting points for the AI page (bestsimilar tag slugs). */
export const POPULAR_THEMES: { label: string; slug: string }[] = [
  { label: "Heist", slug: "2720-heist" },
  { label: "Time travel", slug: "2543-time-travel" },
  { label: "Coming of age", slug: "3260-coming-of-age" },
  { label: "Revenge", slug: "511-revenge" },
  { label: "Dystopia", slug: "10731-dystopia" },
  { label: "Survival", slug: "1523-survival" },
  { label: "Road trip", slug: "1220-road-trip" },
  { label: "Twist ending", slug: "8005-twist-ending" },
  { label: "Feel good", slug: "45403-feel-good" },
  { label: "Serial killer", slug: "3871-serial-killer" },
  { label: "Space", slug: "2539-space" },
  { label: "Mind bending", slug: "107786-mind-bending" },
  { label: "Zombie", slug: "1600-zombie" },
  { label: "Vampire", slug: "2627-vampire" },
  { label: "Superhero", slug: "1448-superhero" },
  { label: "Underdog", slug: "415-underdog" },
];
