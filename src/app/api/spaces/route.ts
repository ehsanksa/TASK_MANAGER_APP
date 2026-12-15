import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const { workspaceId, name, color, icon } = body;
  if (!workspaceId || !name?.trim()) {
    return NextResponse.json({ error: "workspaceId and name required" }, { status: 400 });
  }

  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: session.user.id,
        organizationId: workspace.organizationId,
      },
    },
  });
  if (!membership || !can(membership.role, "create")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const count = await prisma.space.count({ where: { workspaceId } });
  const space = await prisma.space.create({
    data: {
      workspaceId,
      name: name.trim(),
      color: color || workspace.color,
      icon: icon || "layers",
      sortOrder: count,
    },
  });
  return NextResponse.json(space, { status: 201 });
}
