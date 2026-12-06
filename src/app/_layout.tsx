import { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

export default function RootLayout() {
  const [fontsReady] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
  });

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
              headerTitleStyle: { color: colors.foreground, fontFamily: fonts.sansBold, fontSize: 20 },
              headerShadowVisible: false,
              headerBackVisible: false,
              headerLeft: () => <BackButton />,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="movie/[id]" options={overArtwork} />
            <Stack.Screen name="tv/[id]/index" options={overArtwork} />
            <Stack.Screen name="tv/[id]/season/[season]" options={{ title: "" }} />
            <Stack.Screen name="person/[id]" options={{ title: "" }} />
            <Stack.Screen name="collection/[id]" options={{ title: "" }} />
            <Stack.Screen name="lists/[name]" options={{ title: "" }} />
            <Stack.Screen name="youtube/[id]" options={{ title: "" }} />
          </Stack>
          <Toast />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
