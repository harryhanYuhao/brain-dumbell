import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

// export const db = drizzle(neon(process.env.DATABASE_URL!));

// app/lib/db/index.ts
import * as schema from "./schema";
export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
