import { API_RATE_LIMIT, API_RATE_WINDOW_MS } from "@/domain/access/api-scope";
import { isBearerApiKey } from "@/domain/access/api-key-token";
import { parseScopes } from "@/domain/access/api-scope";
import { evaluateRateLimit } from "@/domain/access/rate-limit";
import type { ApiAccessDecision, ApiAccessRequest, ApiAccessStore } from "@/application/access/api-access-store";

export async function decideApiAccess(
  store: ApiAccessStore,
  hashToken: (token: string) => string,
  request: ApiAccessRequest
): Promise<ApiAccessDecision> {
  const header = request.authorizationHeader ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!isBearerApiKey(token)) return { outcome: "unauthorized" };

  const key = await store.findByHash(hashToken(token));
  if (!key || key.revokedAt) return { outcome: "unauthorized" };

  await store.touch(key.id, request.now);
  const slot = await store.consume({
    apiKeyId: key.id,
    method: request.method,
    path: request.path,
    at: request.now,
    limit: API_RATE_LIMIT,
    windowMs: API_RATE_WINDOW_MS,
  });
  const decision = evaluateRateLimit({ recent: slot.recent, now: request.now });
  const view = {
    id: key.id,
    organizationId: key.organizationId,
    createdById: key.createdById,
    scopes: key.scopes,
    name: key.name,
    prefix: key.prefix,
  };

  if (!slot.allowed) return { outcome: "rate_limited", rate: decision };

  if (request.scope && !parseScopes(key.scopes).includes(request.scope)) {
    if (slot.reservationId) await store.complete(slot.reservationId, 403);
    return {
      outcome: "forbidden",
      rate: { ...decision, remaining: Math.max(0, decision.remaining - 1) },
    };
  }

  if (!slot.reservationId) throw new Error("Rate limit reservation was not stored");
  return { outcome: "allowed", key: view, rate: decision, reservationId: slot.reservationId };
}
