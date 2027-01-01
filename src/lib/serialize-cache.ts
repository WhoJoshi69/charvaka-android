import type { PersistedClient } from "@tanstack/react-query-persist-client";

/** Array items turned into JSON per step: small enough that one step never drops a frame for long. */
const SLICE = 250;
/** Lets the change that triggered the save finish redrawing first. */
const START_DELAY_MS = 1000;

const pause = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Same output as JSON.stringify(client), but built in small steps with a breather between them.
 * The cache is several MB (13k+ tracker rows); stringifying it in one go froze scrolling after
 * every add or remove.
 */
export async function serializeCache(client: PersistedClient, startDelay = START_DELAY_MS): Promise<string> {
  await pause(startDelay);
  const queries: string[] = [];
  for (const query of client.clientState.queries) {
    const { state, ...rest } = query;
    const { data, ...stateRest } = state;
    if (Array.isArray(data) && data.length > SLICE) {
      const slices: string[] = [];
      for (let i = 0; i < data.length; i += SLICE) {
        slices.push(JSON.stringify(data.slice(i, i + SLICE)).slice(1, -1));
        await pause();
      }
      queries.push(
        `${JSON.stringify(rest).slice(0, -1)},"state":${JSON.stringify(stateRest).slice(0, -1)},"data":[${slices.join(",")}]}}`,
      );
    } else {
      queries.push(JSON.stringify(query));
      if (queries.length % 10 === 0) await pause();
    }
  }
  const { clientState, ...head } = client;
  return `${JSON.stringify(head).slice(0, -1)},"clientState":{"mutations":${JSON.stringify(clientState.mutations)},"queries":[${queries.join(",")}]}}`;
}
