import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { FormBoard } from "@/components/forms/form-board";

export default async function FormPage({ params }: { params: Promise<{ orgId: string; formId: string }> }) {
  const { orgId, formId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const form = await prisma.form.findFirst({
    where: { id: formId, organizationId: orgId, archived: false },
    include: {
      fields: { orderBy: { sortOrder: "asc" } },
      submissions: { orderBy: { createdAt: "desc" }, include: { submitter: { select: { name: true } } } },
    },
  });
  if (!form) notFound();

  return (
    <FormBoard
      orgId={orgId}
      formId={form.id}
      title={form.title}
      fields={form.fields.map((field) => ({ id: field.id, label: field.label, required: field.required }))}
      submissions={form.submissions.map((submission) => ({
        id: submission.id,
        answers: JSON.parse(submission.answers) as Record<string, string>,
        submitter: submission.submitter.name,
        createdAt: formatDate(submission.createdAt) ?? "",
      }))}
      canEdit={can(role, "edit")}
      canSubmit={can(role, "create")}
      canArchive={can(role, "delete")}
    />
  );
}
