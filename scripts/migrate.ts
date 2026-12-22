import { connect, getDatabaseUrl } from "@/db/client";

const { migrate, close } = await connect(getDatabaseUrl());
await migrate();
await close();
console.log("Migrations applied.");
