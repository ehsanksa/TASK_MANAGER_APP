import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { getOrgHierarchy, publicUserSelect } from "@/lib/hierarchy";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { isDueToday, isOverdue } from "@/lib/utils";
import { parseMeta, type BoardKind, type BoardObject } from "@/lib/whiteboard";
import { WhiteboardCanvas } from "@/components/whiteboards/whiteboard-canvas";
import type { HierarchyFolder, HierarchySpace, HierarchyWorkspace } from "@/types/hierarchy";

function collectLists(workspaces: HierarchyWorkspace[]) {
  const lists: { id: string; label: string }[] = [];
  const walkFolders = (folders: HierarchyFolder[], prefix: string) => {
    folders.forEach((folder) => {
      folder.lists.forEach((list) => lists.push({ id: list.id, label: `${prefix} / ${folder.name} / ${list.name}` }));
      if (folder.children) walkFolders(folder.children, prefix);
    });
  };
  workspaces.forEach((workspace) => {
    workspace.spaces.forEach((space: HierarchySpace) => {
      space.lists.forEach((list) => lists.push({ id: list.id, label: `${workspace.name} / ${space.name} / ${list.name}` }));
      walkFolders(space.folders, `${workspace.name} / ${space.name}`);
    });
  });
  return lists;
}

export default async function WhiteboardPage({
  params,
}: {
  params: Promise<{ orgId: string; whiteboardId: string }>;
}) {
  const { orgId, whiteboardId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const [board, hierarchy, members, tasks] = await Promise.all([
    prisma.whiteboard.findFirst({
      where: { id: whiteboardId, organizationId: orgId, archived: false },
      include: {
        notes: {
          orderBy: { createdAt: "asc" },
          include: {
            task: { select: { id: true, title: true, priority: true, dueDate: true, status: { select: { name: true, color: true } } } },
          },
        },
      },
    }),
    getOrgHierarchy(orgId),
    prisma.membership.findMany({
      where: { organizationId: orgId },
      include: { user: { select: publicUserSelect } },
    }),
    prisma.task.findMany({
      where: { ...activeOrgTaskWhere(orgId), parentId: null },
      select: { dueDate: true, completedAt: true },
    }),
  ]);
  if (!board) notFound();

  const open = tasks.filter((task) => !task.completedAt);
  const notes: BoardObject[] = board.notes.map((note) => ({
    id: note.id,
    kind: (note.kind as BoardKind) || "note",
    text: note.text,
    x: note.x,
    y: note.y,
    width: note.width,
    height: note.height,
    color: note.color,
    taskId: note.taskId,
    meta: parseMeta(note.meta),
    task: note.task
      ? {
          id: note.task.id,
          title: note.task.title,
          priority: note.task.priority,
          dueDate: note.task.dueDate ? note.task.dueDate.toISOString() : null,
          statusName: note.task.status?.name ?? null,
          statusColor: note.task.status?.color ?? null,
        }
      : null,
  }));

  return (
    <WhiteboardCanvas
      orgId={orgId}
      whiteboardId={board.id}
      title={board.title}
      initialNotes={notes}
      initialTheme={board.theme}
      initialDocumentId={board.documentId}
      initialSummary={{
        open: open.length,
        overdue: open.filter((task) => isOverdue(task.dueDate, false)).length,
        dueToday: open.filter((task) => isDueToday(task.dueDate)).length,
      }}
      lists={collectLists(hierarchy)}
      members={members.map((member) => ({ id: member.user.id, name: member.user.name }))}
      canEdit={can(role, "edit")}
      canArchive={can(role, "delete")}
    />
  );
}
