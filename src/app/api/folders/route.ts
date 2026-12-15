import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const { spaceId, name, parentId } = body;
  if (!spaceId || !name?.trim()) {
    return NextResponse.json({ error: "spaceId and name required" }, { status: 400 });
  }

  const space = await prisma.space.findUnique({
    where: { id: spaceId },
    include: { workspace: true },
  });
  if (!space) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const organizationId = space.workspace.organizationId;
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

  if (parentId) {
    const parent = await prisma.folder.findUnique({ where: { id: parentId } });
    if (!parent || parent.spaceId !== spaceId) {
      return NextResponse.json({ error: "Invalid parent folder" }, { status: 400 });
    }
  }

  const count = await prisma.folder.count({ where: { spaceId, parentId: parentId || null } });
  const folder = await prisma.folder.create({
    data: {
      spaceId,
      parentId: parentId || null,
      name: name.trim(),
      sortOrder: count,
    },
  });
  return NextResponse.json(folder, { status: 201 });
}
