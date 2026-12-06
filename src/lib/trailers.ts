import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { db } from "./db";

export const TRAILERS_TABLE = "trailers";

export type TrailerRow = {
  id: string;
  name: string;
  youtube_link: string;
  poster_url: string | null;
  source_url: string;
  created_at: string | null;
};

async function fetchAllTrailers(): Promise<TrailerRow[]> {
  const size = 1000;
  const out: TrailerRow[] = [];
  for (let page = 0; page < 30; page++) {
    const { data, error } = await db
      .from(TRAILERS_TABLE)
      .select("*")
      .order("created_at", { ascending: false, nullsFirst: false })
      .range(page * size, page * size + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as TrailerRow[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

export function useTrailerRows() {
  return useQuery({
    queryKey: ["trailers"],
    queryFn: fetchAllTrailers,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useTrailerActions() {
  const qc = useQueryClient();
  const setRows = (updater: (rows: TrailerRow[]) => TrailerRow[]) =>
    qc.setQueryData<TrailerRow[]>(["trailers"], (prev) => updater(prev ?? []));

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from(TRAILERS_TABLE).delete().eq("id", id);
      if (error) throw new Error(error.message);
      return id;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["trailers"] });
      const prev = qc.getQueryData<TrailerRow[]>(["trailers"]);
      setRows((rows) => rows.filter((r) => r.id !== id));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["trailers"], ctx.prev);
    },
  });

  return { remove };
}
