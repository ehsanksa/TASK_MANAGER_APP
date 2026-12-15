import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { EntityEditor } from "@/components/hierarchy/entity-editor";
import { CreateNodeButton } from "@/components/hierarchy/create-node-button";

export default async function FolderPage({
  params,
}: {
  params: Promise<{ orgId: string; folderId: string }>;
}) {
  const { orgId, folderId } = await params;
  await requireOrgAccess(orgId);

  const folder = await prisma.folder.findUnique({
    where: { id: folderId },
    include: {
      space: { include: { workspace: true } },
      lists: { where: { archived: false }, orderBy: { sortOrder: "asc" } },
      children: { where: { archived: false }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!folder || folder.space.workspace.organizationId !== orgId) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <EntityEditor
            kind="folders"
            id={folder.id}
            name={folder.name}
            description={folder.description}
            color={folder.color}
            eyebrow={`${folder.space.workspace.name} / ${folder.space.name} / Folder`}
          />
        </div>
        <div className="flex gap-2">
          <CreateNodeButton
            label="Add list"
            promptLabel="List name"
            url="/api/lists"
            body={{ folderId: folder.id }}
          />
          <CreateNodeButton
            label="Add subfolder"
            promptLabel="Subfolder name"
            url="/api/folders"
            body={{ spaceId: folder.spaceId, parentId: folder.id }}
          />
        </div>
      </div>
      {folder.children.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {folder.children.map((child) => (
            <Link
              key={child.id}
              href={`/app/${orgId}/folders/${child.id}`}
              className="rounded-lg border border-border bg-card p-4 hover:border-primary/40"
            >
              <h2 className="font-semibold">{child.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Subfolder</p>
            </Link>
          ))}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {folder.lists.map((list) => (
          <Link
            key={list.id}
            href={`/app/${orgId}/lists/${list.id}`}
            className="rounded-lg border border-border bg-card p-4 hover:border-primary/40"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: list.color ?? "#6366F1" }} />
              <h2 className="font-semibold">{list.name}</h2>
            </div>
            <p className="text-sm text-muted-foreground">Open list views</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
