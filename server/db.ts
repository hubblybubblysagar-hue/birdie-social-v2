import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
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
export const db = shouldInitializeDb ? drizzle(neon(databaseUrl!), { schema }) : null;
