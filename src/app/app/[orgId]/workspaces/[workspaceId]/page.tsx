import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { EntityEditor } from "@/components/hierarchy/entity-editor";
import { CreateNodeButton } from "@/components/hierarchy/create-node-button";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ orgId: string; workspaceId: string }>;
}) {
  const { orgId, workspaceId } = await params;
  await requireOrgAccess(orgId);

  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, organizationId: orgId },
    include: {
      spaces: {
        where: { archived: false },
        orderBy: { sortOrder: "asc" },
        include: {
          folders: {
            where: { archived: false },
            orderBy: { sortOrder: "asc" },
            include: { lists: { where: { archived: false }, orderBy: { sortOrder: "asc" } } },
          },
          lists: { where: { archived: false, folderId: null }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!workspace) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <EntityEditor
            kind="workspaces"
            id={workspace.id}
            name={workspace.name}
            description={workspace.description}
            color={workspace.color}
            eyebrow="Workspace"
          />
        </div>
        <CreateNodeButton
          label="Add space"
          promptLabel="Space name"
          url="/api/spaces"
          body={{ workspaceId: workspace.id }}
        />
      </div>
      <div className="space-y-4">
        {workspace.spaces.map((space) => (
          <section key={space.id} className="rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <Link href={`/app/${orgId}/spaces/${space.id}`} className="flex items-center gap-2 font-semibold hover:underline">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: space.color }} />
                {space.name}
              </Link>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {space.folders.map((folder) => (
                <div key={folder.id} className="rounded-md border border-border p-3">
                  <Link href={`/app/${orgId}/folders/${folder.id}`} className="font-medium hover:underline">
                    {folder.name}
                  </Link>
                  <div className="mt-2 space-y-1">
                    {folder.lists.map((list) => (
                      <Link
                        key={list.id}
                        href={`/app/${orgId}/lists/${list.id}`}
                        className="block text-sm text-muted-foreground hover:text-foreground"
                      >
                        {list.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              {space.lists.map((list) => (
                <Link
                  key={list.id}
                  href={`/app/${orgId}/lists/${list.id}`}
                  className="rounded-md border border-border p-3 text-sm font-medium hover:border-primary/40"
                >
                  {list.name}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
