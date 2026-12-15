import { NextRequest, NextResponse } from "next/server";
import { StatusCategory } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

const DEFAULT_STATUSES = [
  { name: "To Do", color: "#64748B", category: StatusCategory.NOT_STARTED, sortOrder: 0 },
  { name: "In Progress", color: "#2563EB", category: StatusCategory.ACTIVE, sortOrder: 1 },
  { name: "Review", color: "#F59E0B", category: StatusCategory.ACTIVE, sortOrder: 2 },
  { name: "Completed", color: "#16A34A", category: StatusCategory.DONE, sortOrder: 3 },
];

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

  const organizationId = await resolveListTargetOrg(folderId, spaceId);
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
      folderId: folderId || null,
      spaceId: spaceId || null,
      color: color || "#6366F1",
      statuses: { create: DEFAULT_STATUSES },
      views: {
        create: [
          { name: "List", type: "list", isDefault: true },
          { name: "Board", type: "board" },
          { name: "Table", type: "table" },
        ],
      },
    },
  });

  return NextResponse.json(list, { status: 201 });
}
