// Local-first cache: the React Query cache is saved to on-device SQLite and restored on launch,
// so the library, badges, posters and YouTube feed render instantly from the last session while
// fresh data loads in the background (stale-while-revalidate), the way Moviebase-style apps behave.
//
// SQLite's key-value store is used instead of AsyncStorage because the cache is several MB
// (13k+ tracker rows) and Android's AsyncStorage can't hold a single value that large.
import Storage from "expo-sqlite/kv-store";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import type { Query } from "@tanstack/react-query";

/** Bump when the shape of cached data changes, to discard caches written by older builds. */
const CACHE_BUSTER = "v1";

/** Cached data older than this is thrown away instead of shown. */
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// ("draft-lists" is left out: it already lives in AsyncStorage and is seeded on launch.)
// Only queries that make the app feel instant on launch are persisted; searches,
// person pages, seasons etc. are cheap to refetch and would just bloat the cache.
const PERSISTED_ROOTS = new Set([
  "tracker",
  "favorite-actors",
  "trailers",
  "feed",
  "detail",
  "youtube-subscriptions",
  "youtube-watched-videos-all",
  "youtube-subscription-feed",
  "youtube-channel-details",
  "studios-featured-logos",
  "for-you",
  "franchises",
  "firstshowing",
  "trailer-match",
  "ai",
  "ai-slug",
  "tmdb-match",
  "letterboxd-popular",
  "letterboxd-list",
]);

// Heavy parts of a title's detail payload. Library cards only need poster/title/rating/dates,
// and the detail page refetches on open, so these are dropped from the saved copy.
const HEAVY_DETAIL_FIELDS = [
  "credits",
  "aggregate_credits",
  "recommendations",
  "images",
  "videos",
  "watch/providers",
  "production_companies",
] as const;

function slimDetail(data: unknown) {
  if (!data || typeof data !== "object") return data;
  const copy: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  for (const field of HEAVY_DETAIL_FIELDS) delete copy[field];
  return copy;
}

export const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: Storage,
    key: "charvaka-query-cache",
    // Serialising a few MB on every change would stall the JS thread; batch writes instead.
    throttleTime: 3000,
    serialize: (client: PersistedClient) =>
      JSON.stringify({
        ...client,
        clientState: {
          ...client.clientState,
          queries: client.clientState.queries.map((q) =>
            q.queryKey[0] === "detail" ? { ...q, state: { ...q.state, data: slimDetail(q.state.data) } } : q,
          ),
        },
      }),
  }),
  maxAge: CACHE_MAX_AGE,
  buster: CACHE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) =>
      query.state.status === "success" && PERSISTED_ROOTS.has(String(query.queryKey[0])),
  },
};
