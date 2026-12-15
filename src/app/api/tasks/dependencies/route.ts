import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  orgId: z.string().min(1),
  blockerId: z.string().min(1),
  blockedId: z.string().min(1),
});

async function tasksInOrg(orgId: string, blockerId: string, blockedId: string) {
  if (blockerId === blockedId) return false;
  const [blockerOrg, blockedOrg] = await Promise.all([getOrgIdFromTask(blockerId), getOrgIdFromTask(blockedId)]);
  return blockerOrg === orgId && blockedOrg === orgId;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid dependency" }, { status: 400 });
  }
  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;
  const allowed = await tasksInOrg(parsed.data.orgId, parsed.data.blockerId, parsed.data.blockedId);
  if (!allowed) return NextResponse.json({ error: "Both tasks must belong to this organization" }, { status: 400 });

  const dependency = await prisma.taskDependency.upsert({
    where: {
      blockerId_blockedId: { blockerId: parsed.data.blockerId, blockedId: parsed.data.blockedId },
    },
    update: {},
    create: { blockerId: parsed.data.blockerId, blockedId: parsed.data.blockedId },
  });
  return NextResponse.json(dependency, { status: 201 });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const parsed = schema.safeParse({
    orgId: url.searchParams.get("orgId") || "",
    blockerId: url.searchParams.get("blockerId") || "",
    blockedId: url.searchParams.get("blockedId") || "",
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid dependency" }, { status: 400 });
  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;
  const allowed = await tasksInOrg(parsed.data.orgId, parsed.data.blockerId, parsed.data.blockedId);
  if (!allowed) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.taskDependency.deleteMany({
    where: { blockerId: parsed.data.blockerId, blockedId: parsed.data.blockedId },
  });
  return NextResponse.json({ ok: true });
}
