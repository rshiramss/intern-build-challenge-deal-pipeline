import type { Database } from "@/db/client";
import { agents, dealEvents, deals } from "@/db/schema";
import { AGENTS, buildSeed } from "./build-seed";

/** Replaces ALL data with fresh demo deals dated relative to `now`. */
export async function seedDatabase(db: Database, now: Date): Promise<void> {
  const seed = buildSeed(now);
  await db.transaction(async (tx) => {
    await tx.delete(dealEvents);
    await tx.delete(deals);
    await tx.delete(agents);
    await tx.insert(agents).values(AGENTS);
    await tx.insert(deals).values(seed.deals);
    await tx.insert(dealEvents).values(seed.events);
  });
}
