import type { PrismaClient } from "@prisma/client";
import type { StatusCategory } from "@/domain/work/status";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import type { WorkCatalog } from "@/application/work/ports";

async function organizationIdForList(db: PrismaClient, listId: string) {
  const list = await db.list.findUnique({
    where: { id: listId },
    include: {
      folder: { include: { space: { include: { workspace: true } } } },
      space: { include: { workspace: true } },
    },
  });
  return list?.folder?.space?.workspace.organizationId ?? list?.space?.workspace.organizationId ?? null;
}

export function createPrismaWorkCatalog(db: PrismaClient): WorkCatalog {
  return {
    organizationIdForList(listId) {
      return organizationIdForList(db, listId);
    },
    async organizationIdForTask(taskId) {
      const task = await db.task.findUnique({ where: { id: taskId }, select: { listId: true } });
      if (!task) return null;
      return organizationIdForList(db, task.listId);
    },
    async listStatus(statusId) {
      const status = await db.status.findUnique({
        where: { id: statusId },
        select: { id: true, listId: true, category: true },
      });
      if (!status) return null;
      return { id: status.id, listId: status.listId, category: status.category as StatusCategory };
    },
    async firstStatusId(listId) {
      const status = await db.status.findFirst({
        where: { listId },
        orderBy: { sortOrder: "asc" },
        select: { id: true },
      });
      return status?.id ?? null;
    },
    async parentTask(parentId) {
      return db.task.findUnique({ where: { id: parentId }, select: { id: true, listId: true } });
    },
    async taskIsActiveInOrganization(organizationId, taskId) {
      const task = await db.task.findFirst({
        where: { id: taskId, ...activeOrgTaskWhere(organizationId) },
        select: { id: true },
      });
      return Boolean(task);
    },
  };
}
