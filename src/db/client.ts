import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

interface Connection {
  db: Database;
  migrate: () => Promise<void>;
  close: () => Promise<void>;
}

const MIGRATIONS = { migrationsFolder: "drizzle" };
const PGLITE_PREFIX = "pglite:";
const MAX_CONNECTIONS_PER_INSTANCE = 5;

/**
 * Opens the database named by a URL: `postgres://…` for a server, or
 * `pglite:<directory>` for embedded Postgres (`pglite:memory` keeps nothing).
 */
export async function connect(url: string): Promise<Connection> {
  return url.startsWith(PGLITE_PREFIX)
    ? connectEmbedded(url.slice(PGLITE_PREFIX.length))
    : connectServer(url);
}

async function connectEmbedded(directory: string): Promise<Connection> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite(directory === "memory" ? undefined : directory);
  const db = drizzle({ client, schema });
  return { db, migrate: () => migrate(db, MIGRATIONS), close: () => client.close() };
}

async function connectServer(url: string): Promise<Connection> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  // Neon and Supabase pool per transaction, which breaks prepared statements.
  const client = postgres(url, { prepare: false, max: MAX_CONNECTIONS_PER_INSTANCE });
  const db = drizzle({ client, schema });
  return { db, migrate: () => migrate(db, MIGRATIONS), close: () => client.end() };
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and try again.");
  }
  return url;
}

// Kept on globalThis so hot reloads reuse one connection instead of leaking them.
const globalStore = globalThis as { dealPipelineConnection?: Promise<Connection> };

/** The app's shared database connection. */
export async function getDb(): Promise<Database> {
  globalStore.dealPipelineConnection ??= connect(getDatabaseUrl());
  try {
    return (await globalStore.dealPipelineConnection).db;
  } catch (error) {
    globalStore.dealPipelineConnection = undefined;
    throw error;
  }
}
