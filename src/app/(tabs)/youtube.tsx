import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Search as SearchIcon, UserCheck, UserPlus } from "lucide-react-native";

import { VideoFeed } from "@/components/youtube/video-feed";
import { Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/section-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from "@/constants/theme";
import { toast } from "@/lib/toast";
import {
  formatSubscribers,
  useChannelSearch,
  useSubscriptionActions,
  useSubscriptionFeed,
  useSubscriptions,
  useWatchedVideos,
  useYoutubeChannelDetails,
  type YoutubeChannelSuggestion,
} from "@/lib/youtube";

function Header({ mode, setMode }: { mode: "feed" | "channels"; setMode: (m: "feed" | "channels") => void }) {
  return (
    <View style={styles.header}>
      <ThemedText style={styles.title}>YouTube</ThemedText>
      <SegmentedTabs
        value={mode}
        onChange={setMode}
        options={[
          { value: "feed", label: "Feed" },
          { value: "channels", label: "Channels" },
        ]}
      />
    </View>
  );
}

/**
 * Watched marks only exist from 2 Sep 2026, when the web feed covered the 20 days before it; anything
 * older was never shown, so it would come back as "new". The feed doesn't reach past this.
 */
const WATCH_TRACKING_START_MS = Date.parse("2026-08-13T00:00:00Z");

/** Unwatched uploads across every subscribed channel, each going back only to when you subscribed. */
function FeedSection({ header }: { header: React.ReactElement }) {
  const { rows, isLoading: subsLoading } = useSubscriptions();
  const { isWatched, isLoading: watchedLoading } = useWatchedVideos();
  const channels = useMemo(() => rows.map((r) => ({ id: r.id, title: r.title, since: Math.max(new Date(r.created_at).getTime() || 0, WATCH_TRACKING_START_MS) })), [rows]);
  const feed = useSubscriptionFeed(channels);
  const unwatched = useMemo(() => feed.videos.filter((v) => !isWatched(v.id)), [feed.videos, isWatched]);
  const loading = subsLoading || watchedLoading || (channels.length > 0 && feed.isLoading);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };
  // If a window holds only a few unwatched videos the list can't scroll, so keep filling the screen
  // (up to a few windows back) without waiting for a scroll.
  const pageCount = feed.data?.pages.length ?? 0;
  useEffect(() => {
    if (!loading && unwatched.length < 8 && pageCount < 4) loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, unwatched.length, pageCount, hasNextPage, isFetchingNextPage]);

  return (
    <VideoFeed
      videos={unwatched}
      isLoading={loading}
      header={header}
      countLabel={loading ? "Loading your feed…" : `${unwatched.length} new · ${hasNextPage ? `last ${feed.days} days` : "since you subscribed"}`}
      emptyText={
        !channels.length
          ? "Subscribe to channels to build your feed."
          : hasNextPage
            ? "Looking further back…"
            : "You're all caught up. No unwatched uploads since you subscribed."
      }
      onEndReached={loadMore}
      loadingMore={isFetchingNextPage}
      onRefresh={() => feed.refetch()}
      refreshing={feed.isRefetching && !isFetchingNextPage}
    />
  );
}

function SearchResult({ channel }: { channel: YoutubeChannelSuggestion }) {
  const router = useRouter();
  const { isSubscribed } = useSubscriptions();
  const { subscribe, unsubscribe } = useSubscriptionActions();
  const subscribed = isSubscribed(channel.id);
  const busy = false;

  const toggle = () => {
    const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't save that change");
    if (subscribed) {
      unsubscribe.mutate(channel.id, { onError });
      toast.success(`Unsubscribed from ${channel.title}`);
    } else {
      subscribe.mutate({ id: channel.id, title: channel.title, thumbnail: channel.thumbnail }, { onError });
      toast.success(`Subscribed to ${channel.title}`);
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.resultRow, pressed && { opacity: 0.8 }]}
      onPress={() => router.push(`/youtube/${channel.id}`)}
    >
      <Image source={{ uri: channel.thumbnail }} style={styles.resultAvatar} contentFit="cover" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <ThemedText numberOfLines={1} style={{ fontFamily: fonts.sansMedium, fontSize: 16 }}>
          {channel.title}
        </ThemedText>
        {channel.description ? (
          <ThemedText variant="muted" numberOfLines={2} style={{ fontSize: 13, marginTop: 2 }}>
            {channel.description}
          </ThemedText>
        ) : null}
      </View>
      <Pressable
        onPress={toggle}
        disabled={busy}
        style={({ pressed }) => [styles.subBtn, subscribed && styles.subBtnOn, (pressed || busy) && { opacity: 0.7 }]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={subscribed ? colors.foreground : colors.primaryForeground} />
        ) : subscribed ? (
          <UserCheck size={18} color={colors.foreground} />
        ) : (
          <UserPlus size={18} color={colors.primaryForeground} />
        )}
      </Pressable>
    </Pressable>
  );
}

function ChannelsSection({ header }: { header: React.ReactElement }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const search = useChannelSearch(debounced);
  const { rows, isLoading } = useSubscriptions();
  // Refresh avatars and subscriber counts live; stored values can go stale.
  const details = useYoutubeChannelDetails(rows.map((r) => r.id));
  const live = useMemo(() => new Map((details.data ?? []).map((d) => [d.id, d])), [details.data]);

  const columns = 3;
  const gap = spacing[3];
  const cardWidth = (width - spacing[4] * 2 - gap * (columns - 1)) / columns;
  const searching = debounced.length >= 2;

  const searchBox = (
    <View style={styles.searchWrap}>
      <SearchIcon size={20} color={colors.mutedForeground} style={styles.searchIcon} />
      <Input value={q} onChangeText={setQ} placeholder="Search YouTube channels" style={styles.searchInput} returnKeyType="search" />
    </View>
  );

  if (searching) {
    return (
      <View style={{ flex: 1 }}>
      {header}
      {searchBox}
      <FlatList
        data={search.data ?? []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
        renderItem={({ item }) => <SearchResult channel={item} />}
        ListEmptyComponent={
          search.isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[8] }} />
          ) : (
            <ThemedText variant="muted" style={{ textAlign: "center", marginTop: spacing[8] }}>
              {search.isError ? "Couldn't search YouTube right now." : `No channels found for "${debounced}".`}
            </ThemedText>
          )
        }
      />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
    {header}
    {searchBox}
    <FlatList
      data={rows}
      key={columns}
      numColumns={columns}
      keyExtractor={(r) => r.id}
      keyboardShouldPersistTaps="handled"
      columnWrapperStyle={{ gap, paddingHorizontal: spacing[4] }}
      ItemSeparatorComponent={() => <View style={{ height: spacing[5] }} />}
      contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
      ListHeaderComponent={
        <SectionHeader title="Your subscriptions" size="md" subtitle={rows.length ? String(rows.length) : undefined} />
      }
      renderItem={({ item }) => {
        const d = live.get(item.id);
        const thumb = d?.thumbnail || item.thumbnail;
        const subs = formatSubscribers(d?.subscriberCount ?? item.subscriber_count);
        return (
          <Pressable
            style={({ pressed }) => [{ width: cardWidth, alignItems: "center" }, pressed && { opacity: 0.8 }]}
            onPress={() => router.push(`/youtube/${item.id}`)}
          >
            <Image source={{ uri: thumb }} style={{ width: cardWidth - 8, height: cardWidth - 8, borderRadius: radius.full }} contentFit="cover" />
            <ThemedText numberOfLines={1} style={styles.channelName}>
              {item.title}
            </ThemedText>
            {subs ? (
              <ThemedText variant="muted" numberOfLines={1} style={{ fontSize: 12, textAlign: "center" }}>
                {subs}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      }}
      ListEmptyComponent={
        isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[8] }} />
        ) : (
          <View style={styles.empty}>
            <ThemedText variant="muted" style={{ textAlign: "center" }}>
              No subscriptions yet. Search for a channel above to subscribe.
            </ThemedText>
          </View>
        )
      }
    />
    </View>
  );
}

export default function YoutubeScreen() {
  const [mode, setMode] = useState<"feed" | "channels">("feed");
  const header = <Header mode={mode} setMode={setMode} />;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {mode === "feed" ? <FeedSection header={header} /> : <ChannelsSection header={header} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[4], gap: spacing[4] },
  title: { fontFamily: fonts.sansBold, fontSize: 30 },
  searchWrap: { justifyContent: "center", marginHorizontal: spacing[4], marginBottom: spacing[5] },
  searchIcon: { position: "absolute", left: spacing[5], zIndex: 1 },
  searchInput: { paddingLeft: spacing[12], height: 52, fontSize: 16 },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  resultAvatar: { width: 56, height: 56, borderRadius: radius.full, backgroundColor: colors.card },
  subBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  subBtnOn: { backgroundColor: colors.card },
  channelName: { marginTop: spacing[2], fontSize: 14, fontFamily: fonts.sansMedium, textAlign: "center" },
  empty: {
    paddingVertical: spacing[12],
    paddingHorizontal: spacing[6],
    marginHorizontal: spacing[4],
    borderRadius: radius["2xl"],
    backgroundColor: colors.surface,
  },
});
