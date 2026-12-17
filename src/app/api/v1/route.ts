import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { API_RATE_LIMIT, API_RATE_WINDOW_MS } from "@/lib/api-scopes";
import { apiError, authorizeApiKey, finish, parseScopes } from "@/lib/api-keys";
import { toPublicOrganization } from "@/lib/public-resources";

export function serviceInfo() {
  return {
    name: "Task Manager API",
    version: "v1",
    documentation: "/docs",
    openapi: "/api/v1/openapi.json",
    rateLimit: {
      limit: API_RATE_LIMIT,
      windowSeconds: API_RATE_WINDOW_MS / 1000,
    },
  };
}

export async function GET(request: Request) {
  const header = request.headers.get("authorization");
  if (!header) {
    return NextResponse.json(serviceInfo(), { headers: { "Cache-Control": "no-store" } });
  }

  const access = await authorizeApiKey(request);
  if ("error" in access) return access.error;

  const organization = await prisma.organization.findUnique({
    where: { id: access.key.organizationId },
  });
  if (!organization) {
    return finish(access, request, 404, apiError("Organization not found", "not_found"));
  }

  return finish(access, request, 200, {
    ...serviceInfo(),
    organization: toPublicOrganization(organization),
    scopes: parseScopes(access.key.scopes),
  });
}
