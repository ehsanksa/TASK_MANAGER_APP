import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { can } from "@/lib/permissions";

type RouteContext = { params: Promise<{ entryId: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const { entryId } = await context.params;
  const orgId = new URL(request.url).searchParams.get("orgId") || "";
  if (!orgId) return NextResponse.json({ error: "orgId is required" }, { status: 400 });

  const access = await requireOrgMembership(orgId, "view");
  if ("error" in access) return access.error;

  const existing = await prisma.timeEntry.findFirst({
    where: { id: entryId, organizationId: orgId },
  });
  if (!existing) return NextResponse.json({ error: "Time entry not found" }, { status: 404 });

  const ownsIt = existing.userId === access.session.user.id;
  if (!ownsIt && !can(access.role, "delete")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.timeEntry.delete({ where: { id: entryId } });
  return NextResponse.json({ ok: true });
}
