import Link from "next/link";
import { FileText } from "lucide-react";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { DocumentCreate } from "./document-create";

export default async function DocumentsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);

  const documents = await prisma.document.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      author: { select: { name: true } },
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-sm text-muted-foreground">Notes and write-ups for this organization.</p>
        </div>
      </div>
      {can(role, "create") ? <DocumentCreate orgId={orgId} /> : null}
      {documents.length ? (
        <div className="space-y-2">
          {documents.map((document) => (
            <Link
              key={document.id}
              href={`/app/${orgId}/documents/${document.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{document.title}</div>
                  <div className="text-xs text-muted-foreground">{document.author.name}</div>
                </div>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">{formatDate(document.updatedAt)}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No documents yet.
        </p>
      )}
    </div>
  );
}
