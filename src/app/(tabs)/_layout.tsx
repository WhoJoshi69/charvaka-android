import { Tabs } from "expo-router";
import { Compass, Search, LibraryBig, Play } from "lucide-react-native";

import { colors } from "@/constants/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Discover", tabBarIcon: ({ color, size }) => <Compass color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: "Search", tabBarIcon: ({ color, size }) => <Search color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="library"
        options={{ title: "Library", tabBarIcon: ({ color, size }) => <LibraryBig color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="trailers"
        options={{ title: "Trailers", tabBarIcon: ({ color, size }) => <Play color={color} size={size} /> }}
      />
    </Tabs>
  );
}
