import { execSync } from "node:child_process";
import { E2E_ENV } from "../../playwright.config";

/** Creates the tables of the throwaway test database. Each spec then reseeds it. */
export default function setup() {
  execSync("npx prisma db push --skip-generate", { stdio: "pipe", env: { ...process.env, ...E2E_ENV } });
}
