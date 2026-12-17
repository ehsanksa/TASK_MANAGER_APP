import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { apiAccess } from "@/infrastructure/composition/access";
import { assembleApiKey, hashApiKey } from "@/infrastructure/security/api-key-codec";
import { prisma } from "@/lib/prisma";
import { type ApiScope } from "@/lib/api-scopes";

export { API_SCOPES, parseScopes, type ApiScope } from "@/lib/api-scopes";

export type RateInfo = {
  limit: number;
  remaining: number;
  reset: number;
};

export type ApiAccess = {
  key: {
    id: string;
    organizationId: string;
    createdById: string;
    scopes: string;
    name: string;
    prefix: string;
  };
  /** Requests remaining before this request is recorded. */
  rate: RateInfo;
  /** Log row reserved for this request. `finish` writes the final status onto it. */
  reservationId: string;
};

export { hashApiKey };

export function generateApiKey() {
  const prefix = randomBytes(4).toString("hex");
  const secret = randomBytes(24).toString("hex");
  return assembleApiKey(prefix, secret);
}

export function apiError(message: string, code: string) {
  return { error: message, code };
}

export function invalidBody(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const issue = error.issues[0];
  if (!issue) return apiError("Invalid input", "bad_request");
  const path = issue.path.map(String).filter(Boolean).join(".");
  const message = path ? `${path}: ${issue.message}` : issue.message;
  return apiError(message, "bad_request");
}

function applyRateHeaders(response: NextResponse, rate: RateInfo, retryAfter?: number) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-RateLimit-Limit", String(rate.limit));
  response.headers.set("X-RateLimit-Remaining", String(Math.max(0, rate.remaining)));
  response.headers.set("X-RateLimit-Reset", String(rate.reset));
  if (retryAfter) response.headers.set("Retry-After", String(retryAfter));
  return response;
}

function unauthorized() {
  const response = NextResponse.json(apiError("Unauthorized", "unauthorized"), { status: 401 });
  response.headers.set("WWW-Authenticate", "Bearer");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function authorizeApiKey(request: Request, scope?: ApiScope) {
  const decision = await apiAccess.decide({
    authorizationHeader: request.headers.get("authorization"),
    scope,
    method: request.method,
    path: new URL(request.url).pathname,
    now: new Date(),
  });

  if (decision.outcome === "unauthorized") return { error: unauthorized() } as const;

  if (decision.outcome === "rate_limited") {
    const response = NextResponse.json(apiError("Rate limit exceeded", "rate_limited"), { status: 429 });
    applyRateHeaders(response, decision.rate, decision.rate.retryAfterSeconds);
    return { error: response } as const;
  }

  if (decision.outcome === "forbidden") {
    const response = NextResponse.json(apiError("This key cannot perform that action", "forbidden"), { status: 403 });
    applyRateHeaders(response, decision.rate);
    return { error: response } as const;
  }

  return {
    key: decision.key,
    rate: {
      limit: decision.rate.limit,
      remaining: decision.rate.remaining,
      reset: decision.rate.reset,
    },
    reservationId: decision.reservationId,
  } as const;
}

export async function finish(access: ApiAccess, request: Request, status: number, body: unknown) {
  await prisma.apiRequestLog.update({
    where: { id: access.reservationId },
    data: {
      status,
      method: request.method,
      path: new URL(request.url).pathname,
    },
  });
  const response = NextResponse.json(body, { status });
  applyRateHeaders(response, {
    ...access.rate,
    remaining: Math.max(0, access.rate.remaining - 1),
  });
  return response;
}
