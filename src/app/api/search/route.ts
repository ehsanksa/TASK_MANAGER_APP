import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get("orgId");
  const q = (searchParams.get("q") || "").trim();

  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  const access = await requireOrgMembership(orgId, "view");
  if ("error" in access) return access.error;

  if (!q) {
    return NextResponse.json({ tasks: [], people: [], lists: [], documents: [], channels: [], goals: [], whiteboards: [], forms: [] });
  }

  const [tasks, people, lists, documents, channels, goals, whiteboards, forms] = await Promise.all([
    prisma.task.findMany({
      where: {
        archived: false,
        title: { contains: q },
        list: {
          OR: [
            { folder: { space: { workspace: { organizationId: orgId } } } },
            { space: { workspace: { organizationId: orgId } } },
          ],
        },
      },
      select: {
        id: true,
        title: true,
        listId: true,
        list: { select: { name: true } },
      },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.user.findMany({
      where: {
        memberships: { some: { organizationId: orgId } },
        OR: [{ name: { contains: q } }, { email: { contains: q } }],
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
      },
      take: 8,
    }),
    prisma.list.findMany({
      where: {
        archived: false,
        name: { contains: q },
        OR: [
          { folder: { space: { workspace: { organizationId: orgId } } } },
          { space: { workspace: { organizationId: orgId } } },
        ],
      },
      select: {
        id: true,
        name: true,
      },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.document.findMany({
      where: {
        organizationId: orgId,
        archived: false,
        title: { contains: q },
      },
      select: { id: true, title: true },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.channel.findMany({
      where: {
        organizationId: orgId,
        archived: false,
        name: { contains: q },
      },
      select: { id: true, name: true },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.goal.findMany({
      where: { organizationId: orgId, archived: false, title: { contains: q } },
      select: { id: true, title: true },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.whiteboard.findMany({
      where: { organizationId: orgId, archived: false, title: { contains: q } },
      select: { id: true, title: true },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.form.findMany({
      where: { organizationId: orgId, archived: false, title: { contains: q } },
      select: { id: true, title: true },
      take: 8,
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      listId: task.listId,
      listName: task.list.name,
    })),
    people,
    lists,
    documents,
    channels,
    goals,
    whiteboards,
    forms,
  });
}
