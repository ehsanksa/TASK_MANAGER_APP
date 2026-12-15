import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { NamedCreate } from "@/components/create-named";

export default async function FormsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const forms = await prisma.form.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { submissions: true, fields: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Forms</h1>
        <p className="text-sm text-muted-foreground">Questions and the answers people submit.</p>
      </div>
      {can(role, "create") ? <NamedCreate orgId={orgId} path="forms" label="Form" placeholder="New form title" /> : null}
      {forms.length ? (
        <div className="space-y-2">
          {forms.map((form) => (
            <Link
              key={form.id}
              href={`/app/${orgId}/forms/${form.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ClipboardList className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{form.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {form._count.fields} {form._count.fields === 1 ? "question" : "questions"} · {form._count.submissions}{" "}
                    {form._count.submissions === 1 ? "submission" : "submissions"}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No forms yet.
        </p>
      )}
    </div>
  );
}
