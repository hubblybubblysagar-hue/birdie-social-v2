import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@shared/schema";

const databaseUrl = process.env.DATABASE_URL;
type StorageBackendMode = "auto" | "database" | "memory";

const rawStorageBackendMode = (process.env.STORAGE_BACKEND ?? "").trim().toLowerCase();
export const storageBackendMode: StorageBackendMode =
  rawStorageBackendMode === "database" || rawStorageBackendMode === "memory" || rawStorageBackendMode === "auto"
    ? rawStorageBackendMode
    : process.env.NODE_ENV === "production"
      ? "database"
      : "auto";

if (storageBackendMode === "database" && !databaseUrl) {
  throw new Error("STORAGE_BACKEND=database requires DATABASE_URL to be set");
}

const shouldInitializeDb = storageBackendMode !== "memory" && Boolean(databaseUrl);

const pool = shouldInitializeDb
  ? new Pool({
      connectionString: databaseUrl!,
      ssl: databaseUrl!.includes("render.com") || databaseUrl!.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : false,
    })
  : null;

export const db = pool ? drizzle({ client: pool, schema }) : null;
