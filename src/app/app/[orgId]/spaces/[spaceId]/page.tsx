import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { EntityEditor } from "@/components/hierarchy/entity-editor";
import { CreateNodeButton } from "@/components/hierarchy/create-node-button";

export default async function SpacePage({
  params,
}: {
  params: Promise<{ orgId: string; spaceId: string }>;
}) {
  const { orgId, spaceId } = await params;
  await requireOrgAccess(orgId);

  const space = await prisma.space.findUnique({
    where: { id: spaceId },
    include: {
      workspace: true,
      folders: {
        where: { archived: false },
        orderBy: { sortOrder: "asc" },
        include: {
          lists: { where: { archived: false }, orderBy: { sortOrder: "asc" } },
          _count: { select: { lists: true } },
        },
      },
      lists: { where: { archived: false, folderId: null }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!space || space.workspace.organizationId !== orgId) notFound();

  const listIds = [
    ...space.lists.map((l) => l.id),
    ...space.folders.flatMap((f) => f.lists.map((l) => l.id)),
  ];
  const taskStats = await prisma.task.groupBy({
    by: ["listId"],
    where: { listId: { in: listIds }, archived: false, parentId: null },
    _count: true,
  });
  const totalTasks = taskStats.reduce((sum, row) => sum + row._count, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <EntityEditor
            kind="spaces"
            id={space.id}
            name={space.name}
            description={space.description}
            color={space.color}
            eyebrow={`${space.workspace.name} / Space · ${totalTasks} tasks`}
          />
        </div>
        <div className="flex gap-2">
          <CreateNodeButton
            label="Add folder"
            promptLabel="Folder name"
            url="/api/folders"
            body={{ spaceId: space.id }}
          />
          <CreateNodeButton
            label="Add list"
            promptLabel="List name"
            url="/api/lists"
            body={{ spaceId: space.id }}
          />
        </div>
      </div>
      {space.lists.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {space.lists.map((list) => (
            <Link
              key={list.id}
              href={`/app/${orgId}/lists/${list.id}`}
              className="rounded-lg border border-border bg-card p-4 hover:border-primary/40"
            >
              <h2 className="font-semibold">{list.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">List in this space</p>
            </Link>
          ))}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {space.folders.map((folder) => (
          <Link
            key={folder.id}
            href={`/app/${orgId}/folders/${folder.id}`}
            className="rounded-lg border border-border bg-card p-4 hover:border-primary/40"
          >
            <h2 className="font-semibold">{folder.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{folder.lists.length} lists</p>
            <div className="mt-3 space-y-1">
              {folder.lists.slice(0, 4).map((list) => (
                <div key={list.id} className="text-sm text-muted-foreground">
                  {list.name}
                </div>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
