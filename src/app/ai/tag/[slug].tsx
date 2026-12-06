import { useLocalSearchParams } from "expo-router";

import { AiGrid } from "@/components/ai-grid";

export default function AiTagPage() {
  const { slug, name } = useLocalSearchParams<{ slug: string; name?: string }>();
  return <AiGrid mode="tag" slug={slug} title={name} />;
}
