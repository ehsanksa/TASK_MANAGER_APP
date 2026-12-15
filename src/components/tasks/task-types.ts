export type TaskUser = {
  id: string;
  name: string;
  email?: string;
  image?: string | null;
};

export type TaskStatus = {
  id: string;
  name: string;
  color: string;
  category: string;
  sortOrder: number;
};

export type TaskRecord = {
  id: string;
  title: string;
  description?: string | null;
  priority: string;
  dueDate?: string | Date | null;
  startDate?: string | Date | null;
  progress: number;
  estimateMin?: number | null;
  archived?: boolean;
  tags: string;
  statusId?: string | null;
  listId: string;
  parentId?: string | null;
  completedAt?: string | Date | null;
  status?: TaskStatus | null;
  assignees: { user: TaskUser }[];
  creator?: TaskUser;
  subtasks?: TaskRecord[];
  checklists?: {
    id: string;
    name: string;
    items: { id: string; text: string; completed: boolean }[];
  }[];
  comments?: {
    id: string;
    body: string;
    createdAt: string | Date;
    author: TaskUser;
  }[];
  activities?: {
    id: string;
    action: string;
    details?: string | null;
    createdAt: string | Date;
    actor: TaskUser;
  }[];
  list?: {
    id: string;
    name: string;
    statuses: TaskStatus[];
    folder?: { name: string; space?: { name: string; workspace?: { name: string } } } | null;
    space?: { name: string; workspace?: { name: string } } | null;
  };
};
