import { connect, getDatabaseUrl } from "@/db/client";
import { deals } from "@/db/schema";
import { seedDatabase } from "@/seed/seed-database";

const isForced = process.argv.includes("--force");

const { db, close } = await connect(getDatabaseUrl());
const isEmpty = (await db.$count(deals)) === 0;
if (isEmpty || isForced) {
  await seedDatabase(db, new Date());
  console.log("Seeded 30 demo deals.");
} else {
  console.log("Database already has deals; left untouched. Use db:reset to replace them.");
}
await close();
