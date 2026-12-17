import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const databaseFile = path.resolve("prisma/test.integration.db");

export default function setup() {
  fs.rmSync(databaseFile, { force: true });
  fs.rmSync(`${databaseFile}-journal`, { force: true });
  const databaseUrl = `file:${databaseFile.replace(/\\/g, "/")}`;
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
    cwd: path.resolve("."),
  });
}
