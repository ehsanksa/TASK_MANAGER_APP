import { afterAll, beforeEach, expect, test } from "vitest";
import { decideApiAccess } from "@/application/access/decide-api-access";
import { createPrismaApiAccessStore } from "@/infrastructure/persistence/prisma-api-access-store";
import { hashApiKey } from "@/infrastructure/security/api-key-codec";
import { db, resetDatabase } from "./database";
import { seedWorkspace } from "./seed";

const now = new Date("2026-06-01T12:00:00.000Z");

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await db.$disconnect();
});

test("persists a forbidden API call and still allows a scoped one", async () => {
  const { user, org } = await seedWorkspace();
  const token = "tm_integration_secret";
  await db.apiKey.create({
    data: {
      organizationId: org.id,
      name: "CI",
      prefix: "integration",
      keyHash: hashApiKey(token),
      scopes: JSON.stringify(["tasks:read"]),
      createdById: user.id,
    },
  });

  const store = createPrismaApiAccessStore(db);
  const denied = await decideApiAccess(store, hashApiKey, {
    authorizationHeader: `Bearer ${token}`,
    scope: "tasks:write",
    method: "POST",
    path: "/api/v1/tasks",
    now,
  });
  expect(denied.outcome).toBe("forbidden");

  const allowed = await decideApiAccess(store, hashApiKey, {
    authorizationHeader: `Bearer ${token}`,
    scope: "tasks:read",
    method: "GET",
    path: "/api/v1/tasks",
    now,
  });
  expect(allowed.outcome).toBe("allowed");
  if (allowed.outcome === "allowed") {
    expect(allowed.key.organizationId).toBe(org.id);
    expect(allowed.rate.remaining).toBe(119);
    await db.apiRequestLog.update({ where: { id: allowed.reservationId }, data: { status: 200 } });
  }

  const logs = await db.apiRequestLog.findMany();
  expect(logs.map((log) => log.status).sort()).toEqual([200, 403]);
  const key = await db.apiKey.findFirst();
  expect(key?.lastUsedAt?.toISOString()).toBe(now.toISOString());
});
