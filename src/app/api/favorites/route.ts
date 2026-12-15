import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromList, getOrgIdFromSpace, getOrgIdFromTask, getOrgIdFromWorkspace, requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  orgId: z.string().min(1),
  targetType: z.enum(["workspace", "space", "folder", "list", "task"]),
  targetId: z.string().min(1),
});

async function targetBelongsToOrg(targetType: string, targetId: string, orgId: string) {
  if (targetType === "workspace") return (await getOrgIdFromWorkspace(targetId)) === orgId;
  if (targetType === "space") return (await getOrgIdFromSpace(targetId)) === orgId;
  if (targetType === "list") return (await getOrgIdFromList(targetId)) === orgId;
  if (targetType === "task") return (await getOrgIdFromTask(targetId)) === orgId;
  const folder = await prisma.folder.findUnique({
    where: { id: targetId },
    include: { space: { include: { workspace: true } } },
  });
  return folder?.space.workspace.organizationId === orgId;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get("orgId");
  const targetType = searchParams.get("targetType");
  const targetId = searchParams.get("targetId");
  if (!orgId || !targetType || !targetId) {
    return NextResponse.json({ error: "orgId, targetType, and targetId are required" }, { status: 400 });
  }
  const parsed = schema.safeParse({ orgId, targetType, targetId });
  if (!parsed.success) return NextResponse.json({ error: "Invalid favorite" }, { status: 400 });

  const access = await requireOrgMembership(parsed.data.orgId, "view");
  if ("error" in access) return access.error;

  const allowed = await targetBelongsToOrg(parsed.data.targetType, parsed.data.targetId, parsed.data.orgId);
  if (!allowed) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const favorite = await prisma.favorite.findUnique({
    where: {
      userId_targetType_targetId: {
        userId: access.session.user.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      },
    },
  });
  return NextResponse.json({ saved: !!favorite });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid favorite" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "view");
  if ("error" in access) return access.error;

  const allowed = await targetBelongsToOrg(parsed.data.targetType, parsed.data.targetId, parsed.data.orgId);
  if (!allowed) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const favorite = await prisma.favorite.upsert({
    where: {
      userId_targetType_targetId: {
        userId: access.session.user.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      },
    },
    update: {},
    create: {
      userId: access.session.user.id,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
    },
  });
  return NextResponse.json(favorite, { status: 201 });
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid favorite" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "view");
  if ("error" in access) return access.error;

  await prisma.favorite.deleteMany({
    where: {
      userId: access.session.user.id,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
    },
  });
  return NextResponse.json({ ok: true });
}
