import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clapperboard, House, Search, TvMinimalPlay, UserRound } from "lucide-react-native";

import { colors, radius } from "@/constants/theme";

type IconCmp = typeof House;

// Moviebase-style tab icon: filled glyph, wrapped in a soft pill when the tab is active.
function TabIcon({ Icon, focused, fill = true }: { Icon: IconCmp; focused: boolean; fill?: boolean }) {
  const tint = focused ? colors.primary : colors.mutedForeground;
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <Icon
        size={24}
        color={tint}
        fill={fill ? tint : "transparent"}
        strokeWidth={fill ? 1.4 : 2.4}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        sceneStyle: { backgroundColor: colors.background },
        tabBarItemStyle: { height: 64, paddingTop: 0, justifyContent: "center", alignItems: "center" },
        tabBarIconStyle: { width: 64, height: 48 },
        tabBarStyle: {
          position: "absolute",
          left: 0,
          right: 0,
          marginHorizontal: 16,
          bottom: Math.max(insets.bottom, 12),
          height: 64,
          paddingBottom: 0,
          paddingTop: 0,
          borderRadius: radius["3xl"] + 4,
          backgroundColor: colors.tabBar,
          borderTopWidth: 0,
          elevation: 12,
          shadowColor: "#000",
          shadowOpacity: 0.45,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: ({ focused }) => <TabIcon Icon={House} focused={focused} /> }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: "Search", tabBarIcon: ({ focused }) => <TabIcon Icon={Search} focused={focused} fill={false} /> }}
      />
      <Tabs.Screen
        name="trailers"
        options={{ title: "Trailers", tabBarIcon: ({ focused }) => <TabIcon Icon={Clapperboard} focused={focused} /> }}
      />
      <Tabs.Screen
        name="youtube"
        options={{ title: "YouTube", tabBarIcon: ({ focused }) => <TabIcon Icon={TvMinimalPlay} focused={focused} fill={false} /> }}
      />
      <Tabs.Screen
        name="library"
        options={{ title: "Library", tabBarIcon: ({ focused }) => <TabIcon Icon={UserRound} focused={focused} /> }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 62,
    height: 46,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  iconPillActive: { backgroundColor: colors.tabActive },
});
