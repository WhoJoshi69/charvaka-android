import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { db } from "./db";

export const FAVORITES_TABLE = "favorite_actors";

export type FavoriteActorRow = {
  id: string;
  user_id: string | null;
  actor_id: number;
  actor_name: string;
  actor_image: string | null;
  added_at: string | null;
};

async function fetchAllFavorites(): Promise<FavoriteActorRow[]> {
  const size = 1000;
  const out: FavoriteActorRow[] = [];
  for (let page = 0; page < 30; page++) {
    const { data, error } = await db
      .from(FAVORITES_TABLE)
      .select("*")
      .order("added_at", { ascending: false, nullsFirst: false })
      .range(page * size, page * size + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as FavoriteActorRow[];
    out.push(...rows);
    if (rows.length < size) break;
  }
  return out;
}

export function useFavoriteActorRows() {
  return useQuery({
    queryKey: ["favorite-actors"],
    queryFn: fetchAllFavorites,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useFavoriteActors() {
  const { data, isLoading } = useFavoriteActorRows();

  return useMemo(() => {
    const rows = data ?? [];
    const ids = new Set(rows.map((r) => r.actor_id));
    return { rows, isLoading, isFavorite: (actorId: number) => ids.has(actorId) };
  }, [data, isLoading]);
}

export function useFavoriteActorActions() {
  const qc = useQueryClient();
  const setRows = (updater: (rows: FavoriteActorRow[]) => FavoriteActorRow[]) =>
    qc.setQueryData<FavoriteActorRow[]>(["favorite-actors"], (prev) => updater(prev ?? []));

  const add = useMutation({
    mutationFn: async (actor: {
      actor_id: number;
      actor_name: string;
      actor_image: string | null;
    }) => {
      const { data, error } = await db
        .from(FAVORITES_TABLE)
        .insert({ ...actor, user_id: null })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as FavoriteActorRow;
    },
    // Optimistic: the heart fills on tap; the real row replaces the placeholder once saved.
    onMutate: async (actor) => {
      await qc.cancelQueries({ queryKey: ["favorite-actors"] });
      const prev = qc.getQueryData<FavoriteActorRow[]>(["favorite-actors"]);
      const temp: FavoriteActorRow = { id: `pending-${actor.actor_id}`, user_id: null, ...actor, added_at: new Date().toISOString() };
      setRows((rows) => [temp, ...rows.filter((r) => r.actor_id !== actor.actor_id)]);
      return { prev };
    },
    onSuccess: (row) => setRows((rows) => [row, ...rows.filter((r) => r.actor_id !== row.actor_id)]),
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["favorite-actors"], ctx.prev);
    },
  });

  const remove = useMutation({
    mutationFn: async (actorId: number) => {
      const { error } = await db.from(FAVORITES_TABLE).delete().eq("actor_id", actorId);
      if (error) throw new Error(error.message);
      return actorId;
    },
    onMutate: async (actorId) => {
      await qc.cancelQueries({ queryKey: ["favorite-actors"] });
      const prev = qc.getQueryData<FavoriteActorRow[]>(["favorite-actors"]);
      setRows((rows) => rows.filter((r) => r.actor_id !== actorId));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["favorite-actors"], ctx.prev);
    },
  });

  return { add, remove };
}
