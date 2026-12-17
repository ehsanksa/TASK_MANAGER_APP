import path from "node:path";
import { PrismaClient } from "@prisma/client";

const databaseFile = path.resolve("prisma/test.integration.db");

export const db = new PrismaClient({
  datasourceUrl: `file:${databaseFile.replace(/\\/g, "/")}`,
});

export async function resetDatabase() {
  await db.organization.deleteMany();
  await db.user.deleteMany();
  await db.outboundMessage.deleteMany();
  await db.verificationToken.deleteMany();
}
