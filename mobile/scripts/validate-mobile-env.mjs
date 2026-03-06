const required = ["EXPO_PUBLIC_SERVER_URL", "EAS_PROJECT_ID"];
const missing = required.filter((key) => !process.env[key] || !String(process.env[key]).trim());

if (missing.length > 0) {
  console.error(`Missing required mobile env vars: ${missing.join(", ")}`);
  process.exit(1);
}

console.log("Mobile env validation passed.");
