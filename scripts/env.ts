/** Load .env.local (then .env) for CLI scripts, like Next.js does for the app. */
for (const f of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(f);
  } catch {
    /* file not present */
  }
}
