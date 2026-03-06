const target = (process.env.TARGET_ENV ?? "production").trim().toLowerCase();

const required = [
  "NODE_ENV",
  "STORAGE_BACKEND",
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ALLOWED_ORIGINS",
  "GOOGLE_PLAY_PACKAGE_NAME",
  "APPLE_WEBHOOK_SECRET",
  "GOOGLE_WEBHOOK_SECRET",
];

const missing = required.filter((key) => !process.env[key] || !String(process.env[key]).trim());
if (missing.length > 0) {
  console.error(`Missing required env vars: ${missing.join(", ")}`);
  process.exit(1);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (process.env.NODE_ENV !== "production") {
  fail("NODE_ENV must be production for staging/production runtime validation.");
}

if (process.env.STORAGE_BACKEND !== "database") {
  fail("STORAGE_BACKEND must be set to database.");
}

if (process.env.ENABLE_MOCK_IAP_VERIFY === "true") {
  fail("ENABLE_MOCK_IAP_VERIFY must never be true in staging/production.");
}

if (process.env.LOCAL_UI_AUTH_BYPASS === "true") {
  fail("LOCAL_UI_AUTH_BYPASS must never be true in staging/production.");
}

const allowedOrigins = String(process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  fail("ALLOWED_ORIGINS must include at least one HTTPS origin.");
}

if (!allowedOrigins.every((origin) => origin.startsWith("https://"))) {
  fail("ALLOWED_ORIGINS must only contain HTTPS origins for staging/production.");
}

if (target === "production" && process.env.E2E_BYPASS_AUTH === "true") {
  fail("E2E_BYPASS_AUTH must be false in production.");
}

console.log(`Environment validation passed for TARGET_ENV=${target}.`);

