// Local-first cache: the React Query cache is saved to on-device SQLite and restored on launch,
// so the library, badges, posters and YouTube feed render instantly from the last session while
// fresh data loads in the background (stale-while-revalidate), the way Moviebase-style apps behave.
//
// SQLite's key-value store is used instead of AsyncStorage because the cache is several MB
// (13k+ tracker rows) and Android's AsyncStorage can't hold a single value that large.
import Storage from "expo-sqlite/kv-store";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { Query } from "@tanstack/react-query";

import { serializeCache } from "@/lib/serialize-cache";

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
  "card",
  "youtube-subscriptions",
  "youtube-watched-videos-all",
  "youtube-subscription-feed-v4",
  "youtube-channel-details",
  "studios-featured-logos",
  "for-you",
  "franchises",
  "firstshowing",
  "trailer-match",
  "ai-slug",
  "letterboxd-popular",
]);

export const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: Storage,
    key: "charvaka-query-cache",
    // Writing a few MB on every change is wasteful (badly while a long list loads hundreds of
    // cards), so batch writes well apart, and build the JSON in steps so it never stalls scrolling.
    throttleTime: 15000,
    serialize: (client) => serializeCache(client),
  }),
  maxAge: CACHE_MAX_AGE,
  buster: CACHE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) =>
      query.state.status === "success" && PERSISTED_ROOTS.has(String(query.queryKey[0])),
  },
};
