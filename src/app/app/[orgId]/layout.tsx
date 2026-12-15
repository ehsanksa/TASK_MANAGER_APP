import { requireOrgAccess } from "@/lib/session";
import { getOrgHierarchy } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import type { SidebarFavorite } from "@/components/layout/hierarchy-sidebar";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { session, membership, org } = await requireOrgAccess(orgId);
  const hierarchy = await getOrgHierarchy(orgId);
  const [unreadCount, storedFavorites] = await Promise.all([
    prisma.notification.count({
      where: { userId: session.user.id, orgId, read: false, archived: false },
    }),
    prisma.favorite.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const ids = (type: string) =>
    storedFavorites.filter((item) => item.targetType === type).map((item) => item.targetId);

  const [favoriteWorkspaces, favoriteSpaces, favoriteFolders, favoriteLists, favoriteTasks] = await Promise.all([
    prisma.workspace.findMany({
      where: { id: { in: ids("workspace") }, organizationId: orgId, archived: false },
      select: { id: true, name: true },
    }),
    prisma.space.findMany({
      where: { id: { in: ids("space") }, archived: false, workspace: { organizationId: orgId } },
      select: { id: true, name: true },
    }),
    prisma.folder.findMany({
      where: { id: { in: ids("folder") }, archived: false, space: { workspace: { organizationId: orgId } } },
      select: { id: true, name: true },
    }),
    prisma.list.findMany({
      where: {
        id: { in: ids("list") },
        archived: false,
        OR: [
          { folder: { space: { workspace: { organizationId: orgId } } } },
          { space: { workspace: { organizationId: orgId } } },
        ],
      },
      select: { id: true, name: true },
    }),
    prisma.task.findMany({
      where: { AND: [{ id: { in: ids("task") } }, activeOrgTaskWhere(orgId)] },
      select: { id: true, title: true },
    }),
  ]);

  const favoriteLookup = new Map<string, SidebarFavorite>();
  for (const item of favoriteWorkspaces) {
    favoriteLookup.set(`workspace:${item.id}`, {
      targetType: "workspace",
      targetId: item.id,
      name: item.name,
      href: `/app/${orgId}/workspaces/${item.id}`,
    });
  }
  for (const item of favoriteSpaces) {
    favoriteLookup.set(`space:${item.id}`, {
      targetType: "space",
      targetId: item.id,
      name: item.name,
      href: `/app/${orgId}/spaces/${item.id}`,
    });
  }
  for (const item of favoriteFolders) {
    favoriteLookup.set(`folder:${item.id}`, {
      targetType: "folder",
      targetId: item.id,
      name: item.name,
      href: `/app/${orgId}/folders/${item.id}`,
    });
  }
  for (const item of favoriteLists) {
    favoriteLookup.set(`list:${item.id}`, {
      targetType: "list",
      targetId: item.id,
      name: item.name,
      href: `/app/${orgId}/lists/${item.id}`,
    });
  }
  for (const item of favoriteTasks) {
    favoriteLookup.set(`task:${item.id}`, {
      targetType: "task",
      targetId: item.id,
      name: item.title,
      href: `/app/${orgId}/tasks/${item.id}`,
    });
  }

  const favorites = storedFavorites
    .map((item) => favoriteLookup.get(`${item.targetType}:${item.targetId}`))
    .filter((item): item is SidebarFavorite => !!item);

  return (
    <AppShell
      orgId={orgId}
      orgName={org.name}
      orgColor={org.brandColor}
      user={{
        id: session.user.id,
        name: membership.user.name,
        email: membership.user.email,
        image: membership.user.image,
        role: membership.role,
      }}
      hierarchy={hierarchy}
      favorites={favorites}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}
