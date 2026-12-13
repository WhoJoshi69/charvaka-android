import { useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { TopTabs, type MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { Clapperboard, House, Search, TvMinimalPlay, UserRound } from "lucide-react-native";

import { colors, radius } from "@/constants/theme";
import { haptics } from "@/lib/haptics";

type IconCmp = typeof House;

const TAB_ICONS: Record<string, { Icon: IconCmp; fill: boolean; label: string }> = {
  index: { Icon: House, fill: true, label: "Home" },
  search: { Icon: Search, fill: false, label: "Search" },
  trailers: { Icon: Clapperboard, fill: true, label: "Trailers" },
  youtube: { Icon: TvMinimalPlay, fill: false, label: "YouTube" },
  library: { Icon: UserRound, fill: true, label: "Library" },
};

const BAR_HEIGHT = 64;
const BAR_PADDING = 8;

/**
 * Floating Moviebase-style pill bar driven by the pager's live swipe position:
 * the highlight bubble slides with your finger and icons cross-fade between grey and orange.
 */
function FloatingTabBar({ state, emitter, jumpTo, position, insets }: MaterialTopTabBarProps) {
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const itemWidth = width > 0 ? (width - BAR_PADDING * 2) / count : 0;
  const indices = state.routes.map((_, i) => i);

  const bubbleX =
    count > 1
      ? position.interpolate({ inputRange: indices, outputRange: indices.map((i) => i * itemWidth), extrapolate: "clamp" })
      : 0;

  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {itemWidth > 0 ? (
          <Animated.View style={[styles.bubble, { width: itemWidth, transform: [{ translateX: bubbleX }] }]} />
        ) : null}

        {state.routes.map((route, i) => {
          const meta = TAB_ICONS[route.name] ?? TAB_ICONS.index;
          const focused = state.index === i;
          const activeOpacity =
            count > 1
              ? position.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: "clamp" })
              : 1;
          const inactiveOpacity = Animated.subtract(1, activeOpacity);
          const scale = position.interpolate({
            inputRange: [i - 1, i, i + 1],
            outputRange: [1, 1.1, 1],
            extrapolate: "clamp",
          });

          const onPress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              haptics.select();
              jumpTo(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              style={styles.item}
            >
              <Animated.View style={{ transform: [{ scale }] }}>
                <Animated.View style={{ opacity: inactiveOpacity }}>
                  <meta.Icon
                    size={24}
                    color={colors.mutedForeground}
                    fill={meta.fill ? colors.mutedForeground : "transparent"}
                    strokeWidth={meta.fill ? 1.4 : 2.4}
                  />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: activeOpacity }]}>
                  <meta.Icon
                    size={24}
                    color={colors.primary}
                    fill={meta.fill ? colors.primary : "transparent"}
                    strokeWidth={meta.fill ? 1.4 : 2.4}
                  />
                </Animated.View>
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <TopTabs
      tabBarPosition="bottom"
      tabBar={(props) => <FloatingTabBar {...props} />}
      keyboardDismissMode="on-drag"
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: true,
        // Render neighbours ahead of time so a swipe never reveals a blank page.
        lazy: true,
        lazyPreloadDistance: 1,
        lazyPlaceholder: () => <View style={{ flex: 1, backgroundColor: colors.background }} />,
        sceneStyle: { backgroundColor: colors.background },
      }}
      style={{ backgroundColor: colors.background }}
    >
      <TopTabs.Screen name="index" options={{ title: "Home" }} />
      <TopTabs.Screen name="search" options={{ title: "Search" }} />
      <TopTabs.Screen name="trailers" options={{ title: "Trailers" }} />
      <TopTabs.Screen name="youtube" options={{ title: "YouTube" }} />
      <TopTabs.Screen name="library" options={{ title: "Library" }} />
    </TopTabs>
  );
}

const styles = StyleSheet.create({
  // Centred and capped so it stays a compact pill on tablets and in landscape.
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  bar: {
    width: "100%",
    maxWidth: 480,
    height: BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: BAR_PADDING,
    borderRadius: radius["3xl"] + 4,
    backgroundColor: colors.tabBar,
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  bubble: {
    position: "absolute",
    left: BAR_PADDING,
    top: (BAR_HEIGHT - 48) / 2,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.tabActive,
  },
  item: { flex: 1, height: BAR_HEIGHT, alignItems: "center", justifyContent: "center" },
});
