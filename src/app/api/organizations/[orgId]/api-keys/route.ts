import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { API_SCOPES, generateApiKey, parseScopes } from "@/lib/api-keys";
import { writeAudit } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(API_SCOPES)).min(1),
});

function present(key: {
  id: string;
  name: string;
  prefix: string;
  scopes: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}) {
  return {
    id: key.id,
    name: key.name,
    prefix: key.prefix,
    scopes: parseScopes(key.scopes),
    createdAt: key.createdAt.toISOString(),
    lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
    revokedAt: key.revokedAt?.toISOString() ?? null,
  };
}

export async function GET(_request: Request, context: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await context.params;
  const access = await requireOrgMembership(orgId, "manage");
  if ("error" in access) return access.error;

  const keys = await prisma.apiKey.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ keys: keys.map(present) });
}

export async function POST(request: Request, context: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await context.params;
  const access = await requireOrgMembership(orgId, "manage");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid key" }, { status: 400 });
  }

  const generated = generateApiKey();
  const key = await prisma.apiKey.create({
    data: {
      organizationId: orgId,
      name: parsed.data.name,
      prefix: generated.prefix,
      keyHash: generated.hash,
      scopes: JSON.stringify(parsed.data.scopes),
      createdById: access.session.user.id,
    },
  });

  await writeAudit({
    organizationId: orgId,
    actorId: access.session.user.id,
    action: "api_key.created",
    targetType: "api_key",
    targetId: key.id,
    metadata: { name: key.name, prefix: key.prefix, scopes: parsed.data.scopes },
  });

  return NextResponse.json({ key: present(key), token: generated.token }, { status: 201 });
}
