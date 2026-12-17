import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { API_RATE_LIMIT, API_RATE_WINDOW_MS, API_SCOPES, type ApiScope } from "@/lib/api-scopes";

export { API_SCOPES, type ApiScope } from "@/lib/api-scopes";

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
};

export function hashApiKey(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function generateApiKey() {
  const prefix = randomBytes(4).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const token = `tm_${prefix}_${secret}`;
  return { token, prefix, hash: hashApiKey(token) };
}

export function parseScopes(value: string): ApiScope[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((scope): scope is ApiScope => API_SCOPES.includes(scope as ApiScope));
  } catch {
    return [];
  }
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

function rateReset() {
  return Math.ceil((Date.now() + API_RATE_WINDOW_MS) / 1000);
}

export async function authorizeApiKey(request: Request, scope?: ApiScope) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token.startsWith("tm_")) {
    return { error: unauthorized() } as const;
  }

  const key = await prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(token) } });
  if (!key || key.revokedAt) {
    return { error: unauthorized() } as const;
  }

  const since = new Date(Date.now() - API_RATE_WINDOW_MS);
  const path = new URL(request.url).pathname;
  const [recent] = await Promise.all([
    prisma.apiRequestLog.count({
      where: { apiKeyId: key.id, createdAt: { gte: since } },
    }),
    prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }),
  ]);
  const reset = rateReset();

  if (recent >= API_RATE_LIMIT) {
    await prisma.apiRequestLog.create({
      data: { apiKeyId: key.id, method: request.method, path, status: 429 },
    });
    const response = NextResponse.json(apiError("Rate limit exceeded", "rate_limited"), { status: 429 });
    applyRateHeaders(
      response,
      { limit: API_RATE_LIMIT, remaining: 0, reset },
      Math.ceil(API_RATE_WINDOW_MS / 1000)
    );
    return { error: response } as const;
  }

  if (scope && !parseScopes(key.scopes).includes(scope)) {
    await prisma.apiRequestLog.create({
      data: { apiKeyId: key.id, method: request.method, path, status: 403 },
    });
    const response = NextResponse.json(apiError("This key cannot perform that action", "forbidden"), {
      status: 403,
    });
    applyRateHeaders(response, {
      limit: API_RATE_LIMIT,
      remaining: Math.max(0, API_RATE_LIMIT - recent - 1),
      reset,
    });
    return { error: response } as const;
  }

  return {
    key: {
      id: key.id,
      organizationId: key.organizationId,
      createdById: key.createdById,
      scopes: key.scopes,
      name: key.name,
      prefix: key.prefix,
    },
    rate: {
      limit: API_RATE_LIMIT,
      remaining: API_RATE_LIMIT - recent,
      reset,
    },
  } as const;
}

export async function recordApiRequest(apiKeyId: string, request: Request, status: number) {
  await prisma.apiRequestLog.create({
    data: {
      apiKeyId,
      method: request.method,
      path: new URL(request.url).pathname,
      status,
    },
  });
}

export async function finish(access: ApiAccess, request: Request, status: number, body: unknown) {
  await recordApiRequest(access.key.id, request, status);
  const response = NextResponse.json(body, { status });
  applyRateHeaders(response, {
    ...access.rate,
    remaining: Math.max(0, access.rate.remaining - 1),
  });
  return response;
}
