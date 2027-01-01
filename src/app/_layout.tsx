import { useEffect, useState } from "react";
import { Stack, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import Toast from "react-native-toast-message";
import {
  useFonts,
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_600SemiBold,
  Roboto_700Bold,
} from "@expo-google-fonts/roboto";

import { CircleButton } from "@/components/ui/circle-button";
import { colors, fonts } from "@/constants/theme";
import { CACHE_MAX_AGE, persistOptions } from "@/lib/query-persist";
import { draftLists, useTrackerRows } from "@/lib/tracker";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  // gcTime must outlive the persisted cache, or restored queries are garbage-collected before use.
  defaultOptions: { queries: { retry: 1, gcTime: CACHE_MAX_AGE } },
});

// Never keep the splash up longer than this, even if restoring the cache is slow or fails.
const SPLASH_TIMEOUT_MS = 2500;

// Seed the draft-lists cache before any screen reads it synchronously via
// useTracker()/useTrackerActions() (AsyncStorage is async, React Query cache reads aren't).
async function seedDraftLists() {
  const names = await draftLists.read();
  queryClient.setQueryData(["draft-lists"], names);
}

// Moviebase-style round back button; "glass" tone when it floats over artwork.
function BackButton({ glass = false }: { glass?: boolean }) {
  const router = useRouter();
  return (
    <CircleButton
      size={44}
      tone={glass ? "glass" : "default"}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      accessibilityLabel="Go back"
      style={{ marginRight: 8 }}
    >
      <ArrowLeft size={22} color={colors.foreground} strokeWidth={2.2} />
    </CircleButton>
  );
}

const overArtwork = {
  title: "",
  headerTransparent: true,
  headerStyle: { backgroundColor: "transparent" },
  headerLeft: () => <BackButton glass />,
} as const;

/** Loads the tracker rows whichever screen opens first; cards only read them from the cache. */
function TrackerSync() {
  useTrackerRows();
  return null;
}

/** Keeps every screen clear of a landscape camera cutout or side navigation bar. */
function SideInsets({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: colors.background }}>
      {children}
    </View>
  );
}

export default function RootLayout() {
  const [fontsReady] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
  });

  const [seeded, setSeeded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    seedDraftLists().finally(() => setSeeded(true));
    const t = setTimeout(() => setTimedOut(true), SPLASH_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, []);

  // Keep the splash up until the on-device cache is back, so the first frame already shows
  // the library, badges and feeds instead of empty placeholders.
  const ready = fontsReady && seeded && (restored || timedOut);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={persistOptions}
          onSuccess={() => setRestored(true)}
          onError={() => setRestored(true)}
        >
          {ready ? (
            <>
              <StatusBar style="light" />
              <TrackerSync />
              <SideInsets>
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: colors.background },
                  headerTintColor: colors.foreground,
                  headerTitleStyle: {
                    color: colors.foreground,
                    fontFamily: fonts.sansBold,
                    fontSize: 20,
                  },
                  headerShadowVisible: false,
                  headerBackVisible: false,
                  // iOS-style push (new page slides in over a parallaxing previous page) feels
                  // smoother than Android's default fade; back swipe follows it in reverse.
                  animation: "ios_from_right",
                  gestureEnabled: true,
                  fullScreenGestureEnabled: true,
                  headerLeft: () => <BackButton />,
                  contentStyle: { backgroundColor: colors.background },
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="movie/[id]" options={overArtwork} />
                <Stack.Screen name="tv/[id]/index" options={overArtwork} />
                <Stack.Screen
                  name="tv/[id]/season/[season]"
                  options={{ title: "" }}
                />
                <Stack.Screen name="person/[id]" options={{ title: "" }} />
                <Stack.Screen name="credits/[type]/[id]" options={{ title: "" }} />
                <Stack.Screen name="collection/[id]" options={{ title: "" }} />
                <Stack.Screen name="lists/[name]" options={{ title: "" }} />
                <Stack.Screen name="youtube/[id]" options={{ title: "" }} />
                <Stack.Screen name="releases" options={{ title: "" }} />
                <Stack.Screen name="cycle" options={{ title: "" }} />
                <Stack.Screen name="studios" options={{ title: "" }} />
                <Stack.Screen name="for-you" options={{ title: "" }} />
                <Stack.Screen name="franchises/index" options={{ title: "" }} />
                <Stack.Screen name="franchises/[id]" options={{ title: "" }} />
                <Stack.Screen name="company/[id]" options={{ title: "" }} />
                <Stack.Screen name="ai/index" options={overArtwork} />
                <Stack.Screen name="ai/tag/[slug]" options={{ title: "" }} />
                <Stack.Screen name="ai/movie/[slug]" options={{ title: "" }} />
                <Stack.Screen name="letterboxd/index" options={{ title: "" }} />
                <Stack.Screen name="letterboxd/[owner]/[slug]" options={{ title: "" }} />
              </Stack>
              </SideInsets>
              <Toast />
            </>
          ) : null}
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
