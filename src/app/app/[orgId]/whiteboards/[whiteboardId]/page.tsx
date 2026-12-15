import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { WhiteboardCanvas } from "@/components/whiteboards/whiteboard-canvas";

export default async function WhiteboardPage({
  params,
}: {
  params: Promise<{ orgId: string; whiteboardId: string }>;
}) {
  const { orgId, whiteboardId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const board = await prisma.whiteboard.findFirst({
    where: { id: whiteboardId, organizationId: orgId, archived: false },
    include: { notes: { orderBy: { createdAt: "asc" } } },
  });
  if (!board) notFound();

  return (
    <WhiteboardCanvas
      orgId={orgId}
      whiteboardId={board.id}
      title={board.title}
      initialNotes={board.notes.map((note) => ({
        id: note.id,
        text: note.text,
        x: note.x,
        y: note.y,
        color: note.color,
      }))}
      canEdit={can(role, "edit")}
      canArchive={can(role, "delete")}
    />
  );
}
