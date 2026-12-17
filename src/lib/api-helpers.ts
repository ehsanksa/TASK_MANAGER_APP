import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { slugify } from "@/domain/shared/slug";
import { DEFAULT_LIST_STATUSES, DEFAULT_LIST_VIEWS } from "@/domain/work/list-template";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can, type Action } from "@/lib/permissions";

export { slugify, DEFAULT_LIST_STATUSES };

export async function uniqueOrgSlug(name: string) {
  const base = slugify(name);
  let slug = base;
  let attempt = 0;
  while (await prisma.organization.findUnique({ where: { slug } })) {
    attempt += 1;
    slug = `${base}-${attempt}`;
  }
  return slug;
}

export async function requireApiSession() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  }
  return { session } as const;
}

export async function requireOrgMembership(orgId: string, action?: Action) {
  const sessionResult = await requireApiSession();
  if ("error" in sessionResult) return { error: sessionResult.error };

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: sessionResult.session.user.id,
        organizationId: orgId,
      },
    },
  });

  if (!membership) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) } as const;
  }

  if (action && !can(membership.role, action)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) } as const;
  }

  return {
    session: sessionResult.session,
    membership,
    role: membership.role as Role,
  } as const;
}

export async function getOrgIdFromList(listId: string) {
  const list = await prisma.list.findUnique({
    where: { id: listId },
    include: {
      folder: { include: { space: { include: { workspace: true } } } },
      space: { include: { workspace: true } },
    },
  });
  return (
    list?.folder?.space?.workspace.organizationId ??
    list?.space?.workspace.organizationId ??
    null
  );
}

export async function getOrgIdFromTask(taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { listId: true },
  });
  if (!task) return null;
  return getOrgIdFromList(task.listId);
}

export async function getOrgIdFromWorkspace(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { organizationId: true },
  });
  return workspace?.organizationId ?? null;
}

export async function getOrgIdFromSpace(spaceId: string) {
  const space = await prisma.space.findUnique({
    where: { id: spaceId },
    include: { workspace: true },
  });
  return space?.workspace.organizationId ?? null;
}

export async function createDefaultStatuses(listId: string) {
  await prisma.status.createMany({
    data: DEFAULT_LIST_STATUSES.map((status) => ({
      listId,
      name: status.name,
      color: status.color,
      category: status.category,
      sortOrder: status.sortOrder,
    })),
  });
  await prisma.savedView.createMany({
    data: DEFAULT_LIST_VIEWS.map((view) => ({ listId, ...view })),
  });
}
