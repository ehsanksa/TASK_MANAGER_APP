import { NextRequest, NextResponse } from "next/server";
import { placeList } from "@/domain/organization/list-placement";
import { DEFAULT_LIST_STATUSES, DEFAULT_LIST_VIEWS } from "@/domain/work/list-template";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

async function resolveListTargetOrg(folderId?: string, spaceId?: string) {
  if (folderId) {
    const folder = await prisma.folder.findUnique({
      where: { id: folderId },
      include: { space: { include: { workspace: true } } },
    });
    return folder?.space.workspace.organizationId ?? null;
  }
  if (spaceId) {
    const space = await prisma.space.findUnique({
      where: { id: spaceId },
      include: { workspace: true },
    });
    return space?.workspace.organizationId ?? null;
  }
  return null;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const { folderId, spaceId, name, color } = body;
  if (!name?.trim() || (!folderId && !spaceId)) {
    return NextResponse.json({ error: "name and folderId or spaceId required" }, { status: 400 });
  }
  const placement = placeList(spaceId, folderId);
  if (!placement.ok) {
    return NextResponse.json({ error: placement.error.message }, { status: 400 });
  }

  const organizationId = await resolveListTargetOrg(placement.value.folderId ?? undefined, placement.value.spaceId ?? undefined);
  if (!organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: session.user.id,
        organizationId,
      },
    },
  });
  if (!membership || !can(membership.role, "create")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await prisma.list.create({
    data: {
      name: name.trim(),
      folderId: placement.value.folderId,
      spaceId: placement.value.spaceId,
      color: color || "#6366F1",
      statuses: { create: DEFAULT_LIST_STATUSES },
      views: { create: DEFAULT_LIST_VIEWS.map((view) => ({ ...view })) },
    },
  });

  return NextResponse.json(list, { status: 201 });
}
