import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export default async function WorkspacesPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  await requireOrgAccess(orgId);

  const workspaces = await prisma.workspace.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { sortOrder: "asc" },
    include: {
      spaces: {
        where: { archived: false },
        include: {
          folders: {
            where: { archived: false },
            include: { lists: { where: { archived: false } } },
          },
          lists: { where: { archived: false } },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="text-sm text-muted-foreground">Organize departments, projects, and lists across your organization.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((ws) => {
          const spaceCount = ws.spaces.length;
          const listCount = ws.spaces.reduce(
            (sum, space) =>
              sum + space.lists.length + space.folders.reduce((s, folder) => s + folder.lists.length, 0),
            0
          );
          return (
            <Link
              key={ws.id}
              href={`/app/${orgId}/workspaces/${ws.id}`}
              className="rounded-lg border border-border bg-card p-4 transition hover:border-primary/40"
            >
              <div className="mb-3 flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: ws.color }} />
                <h2 className="font-semibold">{ws.name}</h2>
              </div>
              <p className="mb-4 line-clamp-2 text-sm text-muted-foreground">
                {ws.description || "No description"}
              </p>
              <div className="flex gap-3 text-xs text-muted-foreground">
                <span>{spaceCount} spaces</span>
                <span>{listCount} top-level lists</span>
                <span className="capitalize">{ws.visibility.toLowerCase()}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
