import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";

export async function DELETE(_request: Request, context: { params: Promise<{ orgId: string; keyId: string }> }) {
  const { orgId, keyId } = await context.params;
  const access = await requireOrgMembership(orgId, "manage");
  if ("error" in access) return access.error;

  const key = await prisma.apiKey.findFirst({ where: { id: keyId, organizationId: orgId } });
  if (!key) return NextResponse.json({ error: "Key not found" }, { status: 404 });
  if (key.revokedAt) return NextResponse.json({ revoked: true });

  await prisma.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
  await writeAudit({
    organizationId: orgId,
    actorId: access.session.user.id,
    action: "api_key.revoked",
    targetType: "api_key",
    targetId: key.id,
    metadata: { name: key.name, prefix: key.prefix },
  });
  return NextResponse.json({ revoked: true });
}
