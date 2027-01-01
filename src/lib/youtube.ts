// YouTube subscriptions data layer, ported from the web app (charvaka/src/lib/youtube.ts).
// Uses the same Supabase tables (`subscriptions`, `youtube_videos`) so both apps share state.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { db } from "./db";

const YOUTUBE_API_KEY = "AIzaSyCMaaiSmUZNcqVG91y-Vriu8PathS-hjcw";
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

export const SUBSCRIPTIONS_TABLE = "subscriptions";
export const YOUTUBE_VIDEOS_TABLE = "youtube_videos";
const WATCHED_LIST = "watched";
const SUBSCRIPTION_FEED_WINDOW_DAYS = 20;
/** A channel in the subscriptions feed; uploads from before `since` (when you subscribed) are left out. */
export type FeedChannel = { id: string; title: string; since: number };

export type SubscriptionRow = {
  id: string;
  title: string;
  thumbnail: string;
  subscriber_count: string | null;
  created_at: string;
};

export type YoutubeChannelSuggestion = { id: string; title: string; description: string; thumbnail: string };

export type YoutubeChannelDetails = { id: string; title: string; thumbnail: string; subscriberCount: string | null };

export type WatchedVideoRow = {
  channel_id: string;
  video_id: string;
  list: string;
  title: string | null;
  thumbnail: string | null;
  created_at: string;
};

export type YoutubeVideo = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  fallbackThumbnail: string;
  publishedAt: string;
  channelId: string;
  channelTitle: string;
};

type Thumbs = { high?: { url: string }; medium?: { url: string }; default?: { url: string } };
const bestThumb = (t?: Thumbs) => t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? "";

export const maxResThumbnail = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
export const videoUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;

/** 1234567 → "1.2M subscribers" */
export function formatSubscribers(count: string | null | undefined) {
  if (!count) return null;
  const n = Number(count);
  if (!Number.isFinite(n)) return null;
  const short =
    n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n);
  return `${short.replace(".0", "")} subscribers`;
}

async function yt<T>(path: string, params: Record<string, string | undefined>): Promise<T> {
  const url = new URL(`${YOUTUBE_API_BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, v);
  url.searchParams.set("key", YOUTUBE_API_KEY);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`YouTube ${path} request failed (${res.status})`);
  return (await res.json()) as T;
}

// ---------- YouTube API ----------

export async function searchYoutubeChannels(query: string): Promise<YoutubeChannelSuggestion[]> {
  const json = await yt<{ items?: { id: { channelId: string }; snippet: { title: string; description: string; thumbnails?: Thumbs } }[] }>(
    "search",
    { part: "snippet", type: "channel", maxResults: "10", q: query },
  );
  return (json.items ?? []).map((item) => ({
    id: item.id.channelId,
    title: item.snippet.title,
    description: item.snippet.description,
    thumbnail: bestThumb(item.snippet.thumbnails),
  }));
}

async function getYoutubeChannelsByIds(channelIds: string[]): Promise<YoutubeChannelDetails[]> {
  const out: YoutubeChannelDetails[] = [];
  for (let i = 0; i < channelIds.length; i += 50) {
    const json = await yt<{
      items?: {
        id: string;
        snippet: { title: string; thumbnails?: Thumbs };
        statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
      }[];
    }>("channels", { part: "snippet,statistics", id: channelIds.slice(i, i + 50).join(",") });
    for (const item of json.items ?? []) {
      out.push({
        id: item.id,
        title: item.snippet.title,
        thumbnail: bestThumb(item.snippet.thumbnails),
        subscriberCount: item.statistics?.hiddenSubscriberCount ? null : (item.statistics?.subscriberCount ?? null),
      });
    }
  }
  return out;
}

// Uploads playlist ids never change, so remember them for the session to save API quota.
const uploadsPlaylistCache = new Map<string, string | null>();

async function getUploadsPlaylistId(channelId: string): Promise<string | null> {
  if (uploadsPlaylistCache.has(channelId)) return uploadsPlaylistCache.get(channelId)!;
  const json = await yt<{ items?: { contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }>("channels", {
    part: "contentDetails",
    id: channelId,
  });
  const id = json.items?.[0]?.contentDetails?.relatedPlaylists?.uploads ?? null;
  uploadsPlaylistCache.set(channelId, id);
  return id;
}

type PlaylistJson = {
  nextPageToken?: string;
  items?: {
    snippet: { title: string; description: string; publishedAt: string; thumbnails?: Thumbs; resourceId: { videoId: string } };
  }[];
};

function toVideo(item: NonNullable<PlaylistJson["items"]>[number], channel: { id: string; title: string }): YoutubeVideo {
  const id = item.snippet.resourceId.videoId;
  return {
    id,
    title: item.snippet.title,
    description: item.snippet.description,
    thumbnail: maxResThumbnail(id),
    fallbackThumbnail: bestThumb(item.snippet.thumbnails),
    publishedAt: item.snippet.publishedAt,
    channelId: channel.id,
    channelTitle: channel.title,
  };
}

export type YoutubeVideoPage = { videos: YoutubeVideo[]; nextPageToken: string | null };

export async function getChannelVideos(
  channel: { id: string; title: string },
  pageToken?: string,
): Promise<YoutubeVideoPage> {
  const playlistId = await getUploadsPlaylistId(channel.id);
  if (!playlistId) return { videos: [], nextPageToken: null };
  const json = await yt<PlaylistJson>("playlistItems", { part: "snippet", maxResults: "24", playlistId, pageToken });
  return { videos: (json.items ?? []).map((i) => toVideo(i, channel)), nextPageToken: json.nextPageToken ?? null };
}

/** Where each channel's uploads listing got to, so older feed windows continue instead of restarting. */
type ChannelCursor = { token: string | null; done: boolean; carry: YoutubeVideo[] };
/** endMs null = "now", resolved at fetch time so refetches (and the persisted cache) pick up new uploads. */
export type FeedPageParam = { endMs: number | null; cursors: Record<string, ChannelCursor> };
export type FeedPage = { videos: YoutubeVideo[]; startMs: number; endMs: number; next: FeedPageParam | null };

/** Collects one channel's uploads newer than startMs, keeping anything older for the next window. */
async function channelWindow(
  channel: FeedChannel,
  startMs: number,
  cursor: ChannelCursor | undefined,
): Promise<{ videos: YoutubeVideo[]; cursor: ChannelCursor }> {
  let { token, done, carry } = cursor ?? { token: null, done: false, carry: [] };
  // Nothing from before the subscription date: once the window reaches it, this channel is finished.
  if (startMs <= channel.since) {
    startMs = channel.since;
  }
  const inWindow: YoutubeVideo[] = [];
  const older: YoutubeVideo[] = [];
  for (const v of carry) (new Date(v.publishedAt).getTime() >= startMs ? inWindow : older).push(v);
  const playlistId = done || older.length ? null : await getUploadsPlaylistId(channel.id).catch(() => null);
  if (!playlistId && !older.length) done = true;
  // Keep paging this channel while its newest unseen upload is still inside the window.
  for (let page = 0; playlistId && !done && !older.length && page < 10; page++) {
    let json: PlaylistJson;
    try {
      json = await yt<PlaylistJson>("playlistItems", { part: "snippet", maxResults: "50", playlistId, pageToken: token ?? undefined });
    } catch {
      break;
    }
    const items = (json.items ?? []).map((i) => toVideo(i, channel));
    for (const v of items) (new Date(v.publishedAt).getTime() >= startMs ? inWindow : older).push(v);
    token = json.nextPageToken ?? null;
    if (!token || !items.length) done = true;
  }
  if (startMs <= channel.since) return { videos: inWindow, cursor: { token: null, done: true, carry: [] } };
  return { videos: inWindow, cursor: { token, done, carry: older } };
}

/** One SUBSCRIPTION_FEED_WINDOW_DAYS-long slice of uploads across every channel, newest first. */
async function getSubscriptionFeedPage(channels: FeedChannel[], param: FeedPageParam): Promise<FeedPage> {
  const endMs = param.endMs ?? Date.now() + 60_000;
  const startMs = endMs - SUBSCRIPTION_FEED_WINDOW_DAYS * 864e5;
  // Channels whose subscription date is after this whole window have nothing left to give.
  const active = channels.filter((c) => !param.cursors[c.id]?.done || param.cursors[c.id]?.carry.length);
  const results = await Promise.all(
    active.map((c) =>
      c.since >= endMs
        ? Promise.resolve({ videos: [], cursor: { token: null, done: true, carry: [] } as ChannelCursor })
        : channelWindow(c, startMs, param.cursors[c.id]),
    ),
  );
  const cursors: Record<string, ChannelCursor> = { ...param.cursors };
  active.forEach((c, i) => (cursors[c.id] = results[i].cursor));
  const videos = results
    .flatMap((r) => r.videos)
    .filter((v) => new Date(v.publishedAt).getTime() < endMs)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const exhausted = channels.every((c) => cursors[c.id]?.done && !cursors[c.id]?.carry.length);
  return { videos, startMs, endMs, next: exhausted ? null : { endMs: startMs, cursors } };
}

// ---------- hooks: YouTube API ----------

export function useChannelSearch(query: string) {
  return useQuery({
    queryKey: ["youtube-channel-search", query],
    queryFn: () => searchYoutubeChannels(query),
    enabled: query.trim().length >= 2,
    staleTime: 10 * 60_000,
  });
}

export function useYoutubeChannelDetails(channelIds: string[]) {
  const key = [...channelIds].sort().join(",");
  return useQuery({
    queryKey: ["youtube-channel-details", key],
    queryFn: () => getYoutubeChannelsByIds(channelIds),
    enabled: channelIds.length > 0,
    staleTime: 5 * 60_000,
  });
}

export function useChannelVideos(channel: { id: string; title: string } | null) {
  const query = useInfiniteQuery({
    queryKey: ["youtube-channel-videos", channel?.id],
    queryFn: ({ pageParam }) => getChannelVideos(channel!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextPageToken ?? undefined,
    enabled: !!channel,
    staleTime: 5 * 60_000,
  });
  return { ...query, videos: query.data?.pages.flatMap((p) => p.videos) ?? [] };
}

export function useSubscriptionFeed(channels: FeedChannel[]) {
  const key = [...channels.map((c) => c.id)].sort().join(",");
  const since = useMemo(() => new Map(channels.map((c) => [c.id, c.since])), [channels]);
  const query = useInfiniteQuery({
    // v4: the first page's end is "now" at fetch time (v3 froze it at the first load, hiding new uploads).
    queryKey: ["youtube-subscription-feed-v4", key],
    queryFn: ({ pageParam }) => getSubscriptionFeedPage(channels, pageParam),
    initialPageParam: { endMs: null, cursors: {} } as FeedPageParam,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: channels.length > 0,
    staleTime: 5 * 60_000,
    maxPages: 12,
  });
  const videos = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((p) => p.videos)
      .filter((v) => new Date(v.publishedAt).getTime() >= (since.get(v.channelId) ?? 0))
      .filter((v) => (seen.has(v.id) ? false : (seen.add(v.id), true)));
  }, [query.data, since]);
  const pages = query.data?.pages ?? [];
  const days = pages.length ? Math.round((pages[0].endMs - pages[pages.length - 1].startMs) / 864e5) : SUBSCRIPTION_FEED_WINDOW_DAYS;
  return { ...query, videos, days };
}

// ---------- hooks: Supabase ----------

async function fetchAll<T>(table: string, build: (q: ReturnType<typeof db.from>) => any): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let page = 0; page < 30; page++) {
    const { data, error } = await build(db.from(table)).range(page * size, page * size + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

const WATCHED_KEY = ["youtube-watched-videos-all"];
const SUBS_KEY = ["youtube-subscriptions"];

export function useWatchedVideos() {
  const { data, isLoading } = useQuery({
    queryKey: WATCHED_KEY,
    queryFn: () =>
      fetchAll<WatchedVideoRow>(YOUTUBE_VIDEOS_TABLE, (q) => q.select("*").eq("list", WATCHED_LIST)),
    staleTime: 60_000,
  });
  return useMemo(() => {
    const ids = new Set((data ?? []).map((r) => r.video_id));
    return { isLoading, isWatched: (videoId: string) => ids.has(videoId) };
  }, [data, isLoading]);
}

export function useMarkVideosWatched() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (videos: YoutubeVideo[]) => {
      const { data, error } = await db
        .from(YOUTUBE_VIDEOS_TABLE)
        .upsert(
          videos.map((v) => ({
            channel_id: v.channelId,
            video_id: v.id,
            list: WATCHED_LIST,
            title: v.title,
            thumbnail: v.thumbnail,
          })),
          { onConflict: "channel_id,video_id,list" },
        )
        .select();
      if (error) throw new Error(error.message);
      return (data ?? []) as WatchedVideoRow[];
    },
    // Optimistic: hide the videos from the feed right away; restore them if the save fails.
    onMutate: async (videos) => {
      await qc.cancelQueries({ queryKey: WATCHED_KEY });
      const prev = qc.getQueryData<WatchedVideoRow[]>(WATCHED_KEY);
      const now = new Date().toISOString();
      const ids = new Set(videos.map((v) => v.id));
      qc.setQueryData<WatchedVideoRow[]>(WATCHED_KEY, (old) => [
        ...videos.map((v) => ({
          channel_id: v.channelId,
          video_id: v.id,
          list: WATCHED_LIST,
          title: v.title,
          thumbnail: v.thumbnail,
          created_at: now,
        })),
        ...(old ?? []).filter((r) => !ids.has(r.video_id)),
      ]);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(WATCHED_KEY, ctx.prev);
    },
  });
}

export function useSubscriptions() {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: SUBS_KEY,
    queryFn: () =>
      fetchAll<SubscriptionRow>(SUBSCRIPTIONS_TABLE, (q) => q.select("*").order("created_at", { ascending: false })),
    staleTime: 5 * 60_000,
  });
  return useMemo(() => {
    const rows = data ?? [];
    const ids = new Set(rows.map((r) => r.id));
    return { rows, isLoading, refetch, isRefetching, isSubscribed: (id: string) => ids.has(id) };
  }, [data, isLoading, refetch, isRefetching]);
}

export function useSubscriptionActions() {
  const qc = useQueryClient();
  const setRows = (updater: (rows: SubscriptionRow[]) => SubscriptionRow[]) =>
    qc.setQueryData<SubscriptionRow[]>(SUBS_KEY, (prev) => updater(prev ?? []));

  const subscribe = useMutation({
    mutationFn: async (channel: { id: string; title: string; thumbnail: string }) => {
      const [details] = await getYoutubeChannelsByIds([channel.id]).catch(() => []);
      const { data, error } = await db
        .from(SUBSCRIPTIONS_TABLE)
        .insert({ ...channel, subscriber_count: details?.subscriberCount ?? null })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as SubscriptionRow;
    },
    // Optimistic: the channel counts as subscribed straight away; the saved row (with subscriber
    // count) replaces the placeholder when the insert finishes.
    onMutate: async (channel) => {
      await qc.cancelQueries({ queryKey: SUBS_KEY });
      const prev = qc.getQueryData<SubscriptionRow[]>(SUBS_KEY);
      const temp: SubscriptionRow = { ...channel, subscriber_count: null, created_at: new Date().toISOString() };
      setRows((rows) => [temp, ...rows.filter((r) => r.id !== channel.id)]);
      return { prev };
    },
    onSuccess: (row) => setRows((rows) => [row, ...rows.filter((r) => r.id !== row.id)]),
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(SUBS_KEY, ctx.prev);
    },
  });

  const unsubscribe = useMutation({
    mutationFn: async (channelId: string) => {
      const { error } = await db.from(SUBSCRIPTIONS_TABLE).delete().eq("id", channelId);
      if (error) throw new Error(error.message);
      return channelId;
    },
    onMutate: async (channelId) => {
      await qc.cancelQueries({ queryKey: SUBS_KEY });
      const prev = qc.getQueryData<SubscriptionRow[]>(SUBS_KEY);
      setRows((rows) => rows.filter((r) => r.id !== channelId));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(SUBS_KEY, ctx.prev);
    },
  });

  return { subscribe, unsubscribe };
}
