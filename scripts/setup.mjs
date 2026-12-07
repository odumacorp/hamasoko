// First-run setup: environment file, secrets, database and demo data.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import webpush from "web-push";

if (!existsSync(".env")) {
  const keys = webpush.generateVAPIDKeys();
  const env = readFileSync(".env.example", "utf8")
    .replace(/^ADMIN_PASSWORD=.*$/m, `ADMIN_PASSWORD=${randomBytes(12).toString("base64url")}`)
    .replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${randomBytes(32).toString("hex")}`)
    .replace(/^CRON_SECRET=.*$/m, `CRON_SECRET=${randomBytes(16).toString("hex")}`)
    .replace(/^SMS_INBOUND_TOKEN=.*$/m, `SMS_INBOUND_TOKEN=${randomBytes(16).toString("hex")}`)
    .replace(/^VAPID_PUBLIC_KEY=.*$/m, `VAPID_PUBLIC_KEY=${keys.publicKey}`)
    .replace(/^VAPID_PRIVATE_KEY=.*$/m, `VAPID_PRIVATE_KEY=${keys.privateKey}`);
  writeFileSync(".env", env);
  console.log("Created .env. The admin password is in ADMIN_PASSWORD there.");
}
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
run("node scripts/prisma-generate.mjs");
run("npx prisma db push --skip-generate");
run("npx tsx prisma/seed.ts");
