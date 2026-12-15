import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { DocumentEditor } from "@/components/documents/document-editor";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ orgId: string; documentId: string }>;
}) {
  const { orgId, documentId } = await params;
  const { role } = await requireOrgAccess(orgId);

  const document = await prisma.document.findFirst({
    where: { id: documentId, organizationId: orgId, archived: false },
  });
  if (!document) notFound();

  return (
    <DocumentEditor
      orgId={orgId}
      documentId={document.id}
      initialTitle={document.title}
      initialBody={document.body}
      canEdit={can(role, "edit")}
      canArchive={can(role, "delete")}
    />
  );
}
