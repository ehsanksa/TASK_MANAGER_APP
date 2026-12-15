import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { getOrgHierarchy, publicUserSelect, taskInclude } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { ListWorkspace } from "@/components/tasks/list-workspace";
import { Skeleton } from "@/components/ui/skeleton";

export default async function ListPage({
  params,
}: {
  params: Promise<{ orgId: string; listId: string }>;
}) {
  const { orgId, listId } = await params;
  await requireOrgAccess(orgId);

  const list = await prisma.list.findUnique({
    where: { id: listId },
    include: {
      statuses: { orderBy: { sortOrder: "asc" } },
      folder: { include: { space: { include: { workspace: true } } } },
      space: { include: { workspace: true } },
    },
  });
  if (!list) notFound();

  const orgFromList =
    list.folder?.space.workspace.organizationId ?? list.space?.workspace.organizationId;
  if (orgFromList !== orgId) notFound();

  const [tasks, members, hierarchy] = await Promise.all([
    prisma.task.findMany({
      where: { listId, archived: false },
      include: taskInclude,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.membership.findMany({
      where: { organizationId: orgId },
      include: { user: { select: publicUserSelect } },
    }),
    getOrgHierarchy(orgId),
  ]);

  const breadcrumb = [
    list.folder?.space.workspace.name ?? list.space?.workspace.name,
    list.folder?.space.name ?? list.space?.name,
    list.folder?.name,
    list.name,
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <Suspense fallback={<div className="p-6"><Skeleton className="h-40 w-full" /></div>}>
      <ListWorkspace
        orgId={orgId}
        listId={listId}
        listName={list.name}
        breadcrumb={breadcrumb}
        tasks={JSON.parse(JSON.stringify(tasks))}
        statuses={list.statuses}
        members={members.map((m) => ({
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          image: m.user.image,
        }))}
        hierarchy={hierarchy}
      />
    </Suspense>
  );
}
