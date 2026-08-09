import { Link, Stack } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/ui/button";
import { ThemedText } from "@/components/ui/themed-text";
import { colors, spacing } from "@/constants/theme";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.container}>
        <ThemedText variant="display" style={styles.code}>
          404
        </ThemedText>
        <ThemedText variant="display" style={styles.title}>
          Page not found
        </ThemedText>
        <ThemedText variant="muted" style={styles.subtitle}>
          The page you're looking for doesn't exist or has been moved.
        </ThemedText>
        <Link href="/" asChild>
          <Button rounded style={{ marginTop: spacing[6] }}>
            Go home
          </Button>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing[6],
    backgroundColor: colors.background,
  },
  code: { fontSize: 64 },
  title: { fontSize: 20, marginTop: spacing[2] },
  subtitle: { textAlign: "center", marginTop: spacing[2] },
});
