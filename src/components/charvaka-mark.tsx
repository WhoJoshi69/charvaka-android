import { Image } from "expo-image";

const RATIO = 1047 / 1166;

/** The Charvaka triquetra (from the web app's public/logo.png), used for the app icon and Charvaka AI. */
export function CharvakaMark({ size = 20 }: { size?: number }) {
  return (
    <Image
      source={require("../../assets/images/charvaka-logo.png")}
      style={{ width: size, height: size * RATIO }}
      contentFit="contain"
      accessibilityIgnoresInvertColors
    />
  );
}
