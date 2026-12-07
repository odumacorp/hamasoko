// Generates the Prisma client for whichever database DATABASE_URL points to.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

if (existsSync(".env") && !process.env.DATABASE_URL) process.loadEnvFile(".env");
const postgres = /^postgres(ql)?:/.test(process.env.DATABASE_URL ?? "");
const source = readFileSync("prisma/schema.prisma", "utf8");
mkdirSync("prisma/postgres", { recursive: true });
writeFileSync("prisma/postgres/schema.prisma", source.replace('provider = "sqlite"', 'provider = "postgresql"'));
const schema = postgres ? "prisma/postgres/schema.prisma" : "prisma/schema.prisma";
execSync(`npx prisma generate --schema ${schema}`, { stdio: "inherit" });
