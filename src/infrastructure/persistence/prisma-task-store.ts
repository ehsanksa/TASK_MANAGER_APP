import type { PrismaClient } from "@prisma/client";
import type { Priority } from "@/domain/work/task";
import type { TaskStore } from "@/application/work/ports";

export function createPrismaTaskStore(db: PrismaClient): TaskStore {
  return {
    async maxSortOrder(listId, parentId) {
      const maxSort = await db.task.aggregate({
        where: { listId, parentId },
        _max: { sortOrder: true },
      });
      return maxSort._max.sortOrder;
    },
    async insert(input) {
      const task = await db.task.create({
        data: {
          listId: input.listId,
          title: input.title,
          description: input.description,
          priority: input.priority,
          statusId: input.statusId,
          parentId: input.parentId,
          dueDate: input.dueDate,
          startDate: input.startDate,
          tags: JSON.stringify(input.tags),
          sortOrder: input.sortOrder,
          creatorId: input.creatorId,
          assignees: input.assigneeIds.length
            ? { create: input.assigneeIds.map((userId) => ({ userId })) }
            : undefined,
          activities: {
            create: {
              actorId: input.activity.actorId,
              orgId: input.activity.orgId,
              action: input.activity.action,
              details: input.activity.details,
            },
          },
        },
        select: { id: true, title: true },
      });
      return task;
    },
    async load(taskId) {
      const task = await db.task.findUnique({
        where: { id: taskId },
        include: { assignees: { select: { userId: true } } },
      });
      if (!task) return null;
      return {
        id: task.id,
        title: task.title,
        priority: task.priority as Priority,
        statusId: task.statusId,
        startDate: task.startDate,
        dueDate: task.dueDate,
        estimateMin: task.estimateMin,
        listId: task.listId,
        assigneeIds: task.assignees.map((assignee) => assignee.userId),
      };
    },
    async save(taskId, data, assigneeIds, activity) {
      await db.$transaction(async (tx) => {
        if (assigneeIds) {
          await tx.taskAssignee.deleteMany({ where: { taskId } });
          if (assigneeIds.length) {
            await tx.taskAssignee.createMany({
              data: assigneeIds.map((userId) => ({ taskId, userId })),
            });
          }
        }
        await tx.task.update({ where: { id: taskId }, data });
        if (activity) {
          await tx.activity.create({
            data: {
              taskId: activity.taskId,
              orgId: activity.orgId,
              actorId: activity.actorId,
              action: activity.action,
              details: activity.details,
            },
          });
        }
      });
    },
  };
}
