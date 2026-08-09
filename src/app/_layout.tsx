import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import {
  useFonts as useSoraFonts,
  Sora_400Regular,
  Sora_500Medium,
  Sora_600SemiBold,
  Sora_700Bold,
} from "@expo-google-fonts/sora";
import { useFonts as useBebasFonts, BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue";

import { colors } from "@/constants/theme";
import { draftLists } from "@/lib/tracker";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
});

// Seed the draft-lists cache before any screen reads it synchronously via
// useTracker()/useTrackerActions() (AsyncStorage is async, React Query cache reads aren't).
async function seedDraftLists() {
  const names = await draftLists.read();
  queryClient.setQueryData(["draft-lists"], names);
}

export default function RootLayout() {
  const [soraLoaded] = useSoraFonts({
    Sora_400Regular,
    Sora_500Medium,
    Sora_600SemiBold,
    Sora_700Bold,
  });
  const [bebasLoaded] = useBebasFonts({ BebasNeue_400Regular });
  const fontsReady = soraLoaded && bebasLoaded;

  useEffect(() => {
    seedDraftLists().finally(() => {
      if (fontsReady) SplashScreen.hideAsync();
    });
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.foreground,
              headerTitleStyle: { color: colors.foreground },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="movie/[id]" options={{ title: "" }} />
            <Stack.Screen name="tv/[id]/index" options={{ title: "" }} />
            <Stack.Screen name="tv/[id]/season/[season]" options={{ title: "" }} />
            <Stack.Screen name="person/[id]" options={{ title: "" }} />
            <Stack.Screen name="collection/[id]" options={{ title: "" }} />
            <Stack.Screen name="lists/[name]" options={{ title: "" }} />
          </Stack>
          <Toast />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
