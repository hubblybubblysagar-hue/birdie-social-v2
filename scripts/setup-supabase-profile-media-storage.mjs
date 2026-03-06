import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFromDotEnvExample() {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  const contents = readFileSync(envPath, "utf8");
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadEnvFromDotEnvExample();

  const supabaseUrl = process.env.SUPABASE_URL ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const viteSupabaseUrl = process.env.VITE_SUPABASE_URL ?? "";
  const viteSupabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY ?? "";
  const bucket = process.env.VITE_SUPABASE_PROFILE_MEDIA_BUCKET ?? "profile-media";

  const missing = [];
  if (!supabaseUrl) missing.push("SUPABASE_URL");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!viteSupabaseUrl) missing.push("VITE_SUPABASE_URL");
  if (!viteSupabaseAnonKey) missing.push("VITE_SUPABASE_ANON_KEY");
  if (!bucket) missing.push("VITE_SUPABASE_PROFILE_MEDIA_BUCKET");

  if (missing.length > 0) {
    throw new Error(
      `Missing required env vars: ${missing.join(", ")}.\n` +
      "Set these in your .env (or shell env) and re-run this command.",
    );
  }

  if (supabaseUrl !== viteSupabaseUrl) {
    console.warn(
      "[warn] SUPABASE_URL and VITE_SUPABASE_URL differ. " +
      "This is valid for some setups, but usually they should match.",
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: buckets, error: listError } = await admin.storage.listBuckets();
  if (listError) throw new Error(`Failed to list buckets: ${listError.message}`);

  const existing = buckets.find((b) => b.name === bucket);
  if (!existing) {
    const { error: createError } = await admin.storage.createBucket(bucket, {
      public: true,
      fileSizeLimit: "30MB",
      allowedMimeTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/quicktime",
        "video/webm",
      ],
    });
    if (createError) throw new Error(`Failed to create bucket "${bucket}": ${createError.message}`);
    console.log(`[ok] Created bucket "${bucket}".`);
  } else {
    const { error: updateError } = await admin.storage.updateBucket(bucket, {
      public: true,
      fileSizeLimit: "30MB",
      allowedMimeTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/quicktime",
        "video/webm",
      ],
    });
    if (updateError) throw new Error(`Failed to update bucket "${bucket}": ${updateError.message}`);
    console.log(`[ok] Updated bucket "${bucket}".`);
  }

  const sqlFile = "supabase/storage_profile_media_policies.sql";
  console.log(
    `\n[manual step] Apply storage policies from ${sqlFile} in Supabase SQL Editor.\n` +
    `Use bucket id: ${bucket}\n`,
  );
}

main().catch((error) => {
  console.error("[error] setup failed");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
