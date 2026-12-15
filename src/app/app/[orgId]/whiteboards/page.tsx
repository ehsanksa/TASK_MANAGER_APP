import Link from "next/link";
import { PenTool } from "lucide-react";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { NamedCreate } from "@/components/create-named";

export default async function WhiteboardsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const boards = await prisma.whiteboard.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { notes: true } }, author: { select: { name: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Whiteboards</h1>
        <p className="text-sm text-muted-foreground">
          Canvas for notes, frames, task cards, and connectors. A connector between task cards saves a blocking dependency.
        </p>
      </div>
      {can(role, "create") ? (
        <NamedCreate orgId={orgId} path="whiteboards" label="Whiteboard" placeholder="New whiteboard title" />
      ) : null}
      {boards.length ? (
        <div className="space-y-2">
          {boards.map((board) => (
            <Link
              key={board.id}
              href={`/app/${orgId}/whiteboards/${board.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <PenTool className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{board.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {board._count.notes} {board._count.notes === 1 ? "note" : "notes"} · {board.author.name}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No whiteboards yet.
        </p>
      )}
    </div>
  );
}
