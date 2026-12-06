import { useLocalSearchParams } from "expo-router";

import { AiGrid } from "@/components/ai-grid";

export default function AiSimilarPage() {
  const { slug, name } = useLocalSearchParams<{ slug: string; name?: string }>();
  return <AiGrid mode="similar" slug={slug} title={name} />;
}
