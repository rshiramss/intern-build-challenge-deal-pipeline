import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  agents,
  dealEvents,
  deals,
  type AgentRow,
  type DealEventRow,
  type DealRow,
} from "@/db/schema";
import type { StageChange } from "@/domain/pipeline";

export async function findAgents(db: Database): Promise<AgentRow[]> {
  return db.select().from(agents).orderBy(asc(agents.name));
}

/** Every deal, or only one agent's when `agentId` is given. */
export async function findDeals(db: Database, agentId?: string): Promise<DealRow[]> {
  return db
    .select()
    .from(deals)
    .where(agentId ? eq(deals.agentId, agentId) : undefined)
    .orderBy(asc(deals.id));
}

/** A deal's timeline, newest first. */
export async function findDealEvents(db: Database, dealId: string): Promise<DealEventRow[]> {
  return db
    .select()
    .from(dealEvents)
    .where(eq(dealEvents.dealId, dealId))
    .orderBy(desc(dealEvents.createdAt), desc(dealEvents.id));
}

export async function findStageChanges(db: Database, agentId?: string): Promise<StageChange[]> {
  const rows = await db
    .select({
      dealId: dealEvents.dealId,
      toStage: dealEvents.toStage,
      createdAt: dealEvents.createdAt,
    })
    .from(dealEvents)
    .innerJoin(deals, eq(deals.id, dealEvents.dealId))
    .where(and(isNotNull(dealEvents.toStage), agentId ? eq(deals.agentId, agentId) : undefined));
  return rows.flatMap(({ toStage, ...row }) => (toStage ? [{ ...row, toStage }] : []));
}
