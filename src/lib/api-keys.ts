import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const API_SCOPES = ["tasks:read", "tasks:write"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

const RATE_LIMIT = 120;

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

export async function authorizeApiKey(request: Request, scope: ApiScope) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token.startsWith("tm_")) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  }

  const key = await prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(token) } });
  if (!key || key.revokedAt) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  }
  if (!parseScopes(key.scopes).includes(scope)) {
    return { error: NextResponse.json({ error: "This key cannot perform that action" }, { status: 403 }) } as const;
  }

  const since = new Date(Date.now() - 60_000);
  const recent = await prisma.apiRequestLog.count({
    where: { apiKeyId: key.id, createdAt: { gte: since } },
  });
  const path = new URL(request.url).pathname;
  if (recent >= RATE_LIMIT) {
    await prisma.apiRequestLog.create({
      data: { apiKeyId: key.id, method: request.method, path, status: 429 },
    });
    return { error: NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 }) } as const;
  }

  await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return { key, path } as const;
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
