type PublicTaskSource = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  statusId: string | null;
  listId: string;
  parentId: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  completedAt: Date | null;
  archived: boolean;
  progress: number;
  estimateMin: number | null;
  createdAt: Date;
  updatedAt: Date;
  status?: { name: string; category: string } | null;
  assignees?: { userId: string }[];
};

export function toPublicTask(task: PublicTaskSource) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    statusId: task.statusId,
    status: task.status ? { name: task.status.name, category: task.status.category } : null,
    listId: task.listId,
    parentId: task.parentId,
    startDate: task.startDate?.toISOString() ?? null,
    dueDate: task.dueDate?.toISOString() ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    archived: task.archived,
    progress: task.progress,
    estimateMin: task.estimateMin,
    assigneeIds: task.assignees?.map((assignee) => assignee.userId) ?? [],
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export const publicTaskInclude = {
  status: { select: { name: true, category: true } },
  assignees: { select: { userId: true } },
} as const;
