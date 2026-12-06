import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Letterboxd list scraping, ported from the web app's letterboxd.server.ts. Lists and the all-time
 * popular lists page are reachable; Letterboxd's search and other browse pages answer 403 to
 * automated requests, so lists are opened by pasting a link or from the popular/recent sections.
 */
const BASE = "https://letterboxd.com";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

export type ListRef = { owner: string; slug: string };
export type ListEntry = { name: string; year: number | null };

export type ListPage = {
  title: string;
  description: string | null;
  owner: string;
  entries: ListEntry[];
  page: number;
  totalPages: number;
};

export type PopularList = ListRef & {
  title: string;
  /** Display name; `owner` stays the username used in URLs. */
  ownerName: string;
  films: string | null;
  likes: string | null;
  preview: string[];
};

const decode = (s: string) =>
  s
    .replace(/&#0*39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lrm;/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–");

/** Accepts a full list URL (letterboxd.com/user/list/slug/), a boxd.it-free path, or "user/slug". */
export function parseListInput(input: string): ListRef | null {
  const t = input.trim();
  if (!t) return null;
  const url = t.match(/letterboxd\.com\/([^/\s]+)\/list\/([^/\s?#]+)/i);
  if (url) return { owner: url[1], slug: url[2] };
  const short = t.match(/^@?([^/\s]+)\/(?:list\/)?([^/\s]+?)\/?$/);
  if (short) return { owner: short[1], slug: short[2] };
  return null;
}

async function getHtml(path: string) {
  const res = await fetch(`${BASE}${path}`, { headers: HEADERS });
  if (res.status === 404) throw new Error("List not found on Letterboxd.");
  if (res.status === 403) throw new Error("Letterboxd refused the request. Try again in a minute.");
  if (!res.ok) throw new Error(`Letterboxd request failed (${res.status})`);
  return res.text();
}

function splitName(raw: string): ListEntry {
  const m = raw.match(/^(.*)\s\((\d{4})\)$/);
  return { name: (m ? m[1] : raw).trim(), year: m ? Number(m[2]) : null };
}

function extractEntries(html: string): ListEntry[] {
  const out: ListEntry[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/data-item-full-display-name="([^"]+)"/g)) {
    const e = splitName(decode(m[1]));
    const key = `${e.name}|${e.year}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

function totalPages(html: string) {
  const block = html.match(/class="paginate-pages">([\s\S]*?)<\/ul>/)?.[1];
  if (!block) return 1;
  const nums = [...block.matchAll(/>(\d+)</g)].map((m) => Number(m[1]));
  return nums.length ? Math.max(...nums) : 1;
}

/** One page (100 titles) of a list. */
export async function getListPage({ owner, slug }: ListRef, page: number): Promise<ListPage> {
  const html = await getHtml(page <= 1 ? `/${owner}/list/${slug}/` : `/${owner}/list/${slug}/page/${page}/`);
  const entries = extractEntries(html);
  if (page <= 1 && !entries.length) throw new Error("Couldn't find any titles in this list.");
  const title = html.match(/<h1 class="title-1 prettify">([^<]+)<\/h1>/)?.[1];
  const desc = html.match(/<meta property="og:description" content="([^"]*)"/)?.[1];
  // <title> reads "‎Robot, a list of films by Kalgi13 • Letterboxd".
  const ownerName = html.match(/<title>[^<]*a list of films by ([^<]+?) &bull;/)?.[1];
  return {
    title: title ? decode(title).trim() : slug.replace(/-/g, " "),
    description: desc ? decode(desc).trim() || null : null,
    owner: ownerName ? decode(ownerName).trim() : owner,
    entries,
    page,
    totalPages: totalPages(html),
  };
}

/** The all-time popular lists (the only browse page Letterboxd serves to apps like this). */
export async function getPopularLists(): Promise<PopularList[]> {
  const html = await getHtml("/lists/popular/");
  const out: PopularList[] = [];
  for (const [article] of html.matchAll(/<article class="list-summary[\s\S]*?<\/article>/g)) {
    const link = article.match(/<h2 class="name[^"]*">\s*<a href="\/([^/"]+)\/list\/([^/"]+)\/">([^<]+)<\/a>/);
    if (!link) continue;
    const owner = article.match(/<strong class="displayname">([^<]+)<\/strong>/)?.[1];
    const films = article.match(/<span class="value">([^<]+)<\/span>/)?.[1];
    const likes = article.match(/glyph -like[\s\S]*?<span class="label">([^<]+)<\/span>/)?.[1];
    const preview = [...article.matchAll(/data-item-full-display-name="([^"]+)"/g)]
      .slice(0, 4)
      .map((m) => splitName(decode(m[1])).name);
    out.push({
      owner: link[1],
      slug: link[2],
      ownerName: owner ? decode(owner).trim() : link[1],
      title: decode(link[3]).trim(),
      films: films ? decode(films).trim() : null,
      likes: likes ?? null,
      preview,
    });
  }
  return out;
}

// ---- Recently opened lists (kept on the phone) ----

export type RecentList = ListRef & { title: string; ownerName: string; count: number | null };
const RECENT_KEY = "letterboxd-recent";

export function useRecentLists() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["letterboxd-recent"],
    queryFn: async (): Promise<RecentList[]> => JSON.parse((await AsyncStorage.getItem(RECENT_KEY)) ?? "[]"),
    staleTime: Infinity,
  });
  const save = async (next: RecentList[]) => {
    qc.setQueryData(["letterboxd-recent"], next);
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };
  const same = (a: ListRef, b: ListRef) => a.owner === b.owner && a.slug === b.slug;
  return {
    recent: q.data ?? [],
    remember: (list: RecentList) => save([list, ...(q.data ?? []).filter((l) => !same(l, list))].slice(0, 12)),
    forget: (ref: ListRef) => save((q.data ?? []).filter((l) => !same(l, ref))),
  };
}
