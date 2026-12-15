import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orgId = request.nextUrl.searchParams.get("orgId");
  if (!orgId) return NextResponse.json({ error: "orgId required" }, { status: 400 });

  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: orgId } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const workspaces = await prisma.workspace.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { sortOrder: "asc" },
    include: {
      spaces: {
        where: { archived: false },
        include: {
          _count: { select: { folders: true, lists: true } },
        },
      },
    },
  });
  return NextResponse.json(workspaces);
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const { orgId, name, description, color, icon } = body;
  if (!orgId || !name?.trim()) {
    return NextResponse.json({ error: "orgId and name required" }, { status: 400 });
  }

  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: orgId } },
  });
  if (!membership || !can(membership.role, "create")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const count = await prisma.workspace.count({ where: { organizationId: orgId } });
  const workspace = await prisma.workspace.create({
    data: {
      organizationId: orgId,
      name: name.trim(),
      description: description || null,
      color: color || "#6366F1",
      icon: icon || "briefcase",
      sortOrder: count,
    },
  });

  await prisma.space.create({
    data: {
      workspaceId: workspace.id,
      name: "General",
      icon: "layers",
      color: workspace.color,
    },
  });

  return NextResponse.json(workspace, { status: 201 });
}
