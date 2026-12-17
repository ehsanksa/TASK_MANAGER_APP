import { describe, expect, test } from "vitest";
import { decideApiAccess } from "@/application/access/decide-api-access";
import type { ApiAccessStore, StoredApiKey } from "@/application/access/api-access-store";

const now = new Date("2026-06-01T12:00:00.000Z");

function store(overrides?: Partial<StoredApiKey> & { recent?: number }) {
  const logs: number[] = [];
  const key: StoredApiKey = {
    id: "key-1",
    organizationId: "org-1",
    createdById: "user-1",
    scopes: '["tasks:read"]',
    name: "CI",
    prefix: "abcd",
    revokedAt: overrides?.revokedAt ?? null,
  };
  const api: ApiAccessStore = {
    async findByHash() {
      return key;
    },
    async touch() {},
    async consume() {
      const recent = overrides?.recent ?? 0;
      if (recent >= 120) {
        logs.push(429);
        return { recent, allowed: false, reservationId: null };
      }
      return { recent, allowed: true, reservationId: "slot-1" };
    },
    async complete(_reservationId, status) {
      logs.push(status);
    },
  };
  return { api, logs, key };
}

describe("decideApiAccess", () => {
  test("rejects a missing or revoked key before it counts the request", async () => {
    const missing = store();
    missing.api.findByHash = async () => null;
    const denied = await decideApiAccess(missing.api, (token) => token, {
      authorizationHeader: "Bearer tm_missing",
      method: "GET",
      path: "/api/v1/tasks",
      now,
    });
    expect(denied.outcome).toBe("unauthorized");
    expect(missing.logs).toEqual([]);

    const revoked = store({ revokedAt: now });
    const blocked = await decideApiAccess(revoked.api, (token) => token, {
      authorizationHeader: "Bearer tm_revoked",
      method: "GET",
      path: "/api/v1/tasks",
      now,
    });
    expect(blocked.outcome).toBe("unauthorized");
  });

  test("blocks a key that lacks the scope and records the denial", async () => {
    const { api, logs } = store();
    const decision = await decideApiAccess(api, (token) => token, {
      authorizationHeader: "Bearer tm_ok",
      scope: "tasks:write",
      method: "POST",
      path: "/api/v1/tasks",
      now,
    });
    expect(decision.outcome).toBe("forbidden");
    if (decision.outcome === "forbidden") expect(decision.rate.remaining).toBe(119);
    expect(logs).toEqual([403]);
  });

  test("stops once the rolling window is full", async () => {
    const { api, logs } = store({ recent: 120 });
    const decision = await decideApiAccess(api, (token) => token, {
      authorizationHeader: "Bearer tm_ok",
      scope: "tasks:read",
      method: "GET",
      path: "/api/v1/tasks",
      now,
    });
    expect(decision.outcome).toBe("rate_limited");
    expect(logs).toEqual([429]);
  });
});
