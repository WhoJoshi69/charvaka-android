// Latest trailer coverage from FirstShowing.net, scraped the same way as the web app.
// The phone fetches the listing pages directly (no CORS in React Native). Unlike the web app,
// which downloads every article up front, an article is only fetched when its trailer is played.
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { kindOf, searchMulti, type MediaKind, type TmdbItem } from "./tmdb";

const LIST_URL = "https://www.firstshowing.net/category/trailers/";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0 Mobile Safari/537.36",
};
/** Listing pages fetched per scroll step (12 trailers each). */
const PAGES_PER_STEP = 2;

export type FeedTrailer = {
  headline: string;
  url: string;
  thumbnail: string | null;
  excerpt: string;
  /** Titles quoted in the headline, e.g. 'Spider-Man: Beyond the Spider-Verse'. */
  titles: string[];
};

function decodeEntities(s: string) {
  return s
    .replace(/&#8217;|&#039;|&#8216;/g, "'")
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8230;/g, "…")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

const stripTags = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

// A quoted title starts after a space/bracket/dash and ends before space or punctuation, so
// possessives ("Kopple's") aren't mistaken for quotes but "'Ocean's Eleven'" still works.
const QUOTED = /(?:^|[\s(\u2014\u2013-])'((?:[^']|'(?=[a-z]))+?)'(?=$|[\s,.:;!?)\u2014\u2013-])/g;

export const titlesFromHeadline = (headline: string) =>
  [...headline.matchAll(QUOTED)].map((m) => m[1]).filter(Boolean);

function parseListing(html: string): FeedTrailer[] {
  const re = /<h2>\s*<a href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h2>/g;
  const matches = [...html.matchAll(re)];
  return matches.map((m, i) => {
    const block = html.slice(m.index ?? 0, matches[i + 1]?.index ?? html.length);
    const headline = decodeEntities(m[2].trim());
    const thumb = block.match(/<div class="image"[\s\S]*?<img[^>]*src="([^"]+)"/)?.[1] ?? null;
    const para = block.match(/<\/div>\s*<p>([\s\S]*?)<\/p>/)?.[1] ?? "";
    return { headline, url: m[1], thumbnail: thumb, excerpt: stripTags(para), titles: titlesFromHeadline(headline) };
  });
}

async function fetchListingPage(page: number) {
  const res = await fetch(page > 1 ? `${LIST_URL}page/${page}/` : LIST_URL, { headers: HEADERS });
  if (!res.ok) throw new Error(`FirstShowing request failed (${res.status})`);
  return parseListing(await res.text());
}

export function useTrailerFeed() {
  return useInfiniteQuery({
    queryKey: ["firstshowing", "feed"],
    queryFn: async ({ pageParam }) => {
      const pages = Array.from({ length: PAGES_PER_STEP }, (_, i) => pageParam + i);
      const results = await Promise.all(pages.map((p) => fetchListingPage(p).catch(() => [] as FeedTrailer[])));
      if (pageParam === 1 && results.every((r) => !r.length)) throw new Error("Couldn't load the trailer feed");
      return { trailers: results.flat(), next: pageParam + PAGES_PER_STEP };
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.trailers.length ? last.next : undefined),
    staleTime: 30 * 60_000,
    // Persisted feeds can grow long; on launch only the first step is refetched.
    maxPages: 8,
  });
}

/** The YouTube id and publish date live on the article page. */
export async function fetchArticle(url: string) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`FirstShowing article failed (${res.status})`);
  const html = await res.text();
  const youtubeId =
    html.match(/<em>Source:<\/em>\s*<a href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1] ??
    html.match(/youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)([\w-]{11})/)?.[1] ??
    null;
  const publishedAt = html.match(/<meta property="article:published_time" content="([^"]+)"/)?.[1] ?? null;
  return { youtubeId, publishedAt };
}

export const articleQuery = (url: string) => ({
  queryKey: ["firstshowing", "article", url],
  queryFn: () => fetchArticle(url),
  staleTime: Infinity,
});

export type TrailerMatch = { item: TmdbItem; kind: MediaKind } | null;

/** Best TMDB match for a quoted title; upcoming/recent titles are preferred over old namesakes. */
export function useTrailerMatch(title: string | undefined) {
  return useQuery({
    queryKey: ["trailer-match", title],
    enabled: !!title,
    staleTime: 7 * 24 * 60 * 60_000,
    queryFn: async (): Promise<TrailerMatch> => {
      const results = (await searchMulti(title!)).results.filter((r) => r.media_type === "movie" || r.media_type === "tv");
      const norm = (s?: string) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const exact = results.filter((r) => norm(r.title ?? r.name) === norm(title));
      const pool = exact.length ? exact : results;
      const thisYear = new Date().getFullYear();
      const recent = pool.find((r) => {
        const y = Number((r.release_date ?? r.first_air_date ?? "").slice(0, 4));
        return !y || y >= thisYear - 1;
      });
      const match = recent ?? pool[0];
      return match ? { item: match, kind: kindOf(match) } : null;
    },
  });
}
