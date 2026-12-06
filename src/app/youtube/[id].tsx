import { useEffect, useMemo } from "react";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { VideoFeed } from "@/components/youtube/video-feed";
import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, fonts, radius, spacing } from "@/constants/theme";
import { toast } from "@/lib/toast";
import {
  formatSubscribers,
  useChannelVideos,
  useSubscriptionActions,
  useSubscriptions,
  useWatchedVideos,
  useYoutubeChannelDetails,
} from "@/lib/youtube";

// Keep paging older uploads until at least this many unwatched videos are on screen.
const MIN_VISIBLE = 6;

export default function YoutubeChannelPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { rows, isSubscribed } = useSubscriptions();
  const { subscribe, unsubscribe } = useSubscriptionActions();
  const details = useYoutubeChannelDetails(id ? [id] : []);
  const row = rows.find((r) => r.id === id);
  const live = details.data?.[0];

  const channel = useMemo(() => {
    const title = live?.title ?? row?.title;
    return id && title ? { id, title } : null;
  }, [id, live?.title, row?.title]);

  const { videos, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage, refetch, isRefetching } = useChannelVideos(channel);
  const { isWatched } = useWatchedVideos();
  const unwatched = useMemo(() => videos.filter((v) => !isWatched(v.id)), [videos, isWatched]);

  useEffect(() => {
    if (!isLoading && !isFetchingNextPage && hasNextPage && unwatched.length < MIN_VISIBLE) fetchNextPage();
  }, [isLoading, isFetchingNextPage, hasNextPage, unwatched.length, fetchNextPage]);

  if (!channel) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const subscribed = isSubscribed(channel.id);
  const busy = subscribe.isPending || unsubscribe.isPending;
  const thumb = live?.thumbnail || row?.thumbnail;
  const subs = formatSubscribers(live?.subscriberCount ?? row?.subscriber_count);

  const toggleSub = async () => {
    try {
      if (subscribed) {
        await unsubscribe.mutateAsync(channel.id);
        toast.success(`Unsubscribed from ${channel.title}`);
      } else {
        await subscribe.mutateAsync({ id: channel.id, title: channel.title, thumbnail: thumb ?? "" });
        toast.success(`Subscribed to ${channel.title}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  const header = (
    <View style={styles.header}>
      {thumb ? <Image source={{ uri: thumb }} style={styles.avatar} contentFit="cover" /> : <View style={styles.avatar} />}
      <ThemedText style={styles.name} numberOfLines={2}>
        {channel.title}
      </ThemedText>
      {subs ? (
        <ThemedText variant="muted" style={{ fontSize: 14, marginTop: 2 }}>
          {subs}
        </ThemedText>
      ) : null}
      <Button
        rounded
        variant={subscribed ? "secondary" : "default"}
        loading={busy}
        onPress={toggleSub}
        style={{ marginTop: spacing[4], minWidth: 150 }}
      >
        {subscribed ? "Subscribed" : "Subscribe"}
      </Button>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <VideoFeed
        videos={unwatched}
        isLoading={isLoading}
        header={header}
        showChannel={false}
        countLabel={`${unwatched.length}${hasNextPage ? "+" : ""} unwatched`}
        emptyText="You've watched everything from this channel."
        onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
        loadingMore={isFetchingNextPage}
        onRefresh={() => refetch()}
        refreshing={isRefetching}
        bottomInset={insets.bottom + spacing[8]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { alignItems: "center", paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[6] },
  avatar: { width: 96, height: 96, borderRadius: radius.full, backgroundColor: colors.card },
  name: { marginTop: spacing[3], fontFamily: fonts.sansBold, fontSize: 24, textAlign: "center" },
});
