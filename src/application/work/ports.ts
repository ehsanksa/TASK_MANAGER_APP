import type { Result } from "@/domain/shared/result";
import type { Role } from "@/domain/identity/role";
import type { StatusCategory } from "@/domain/work/status";
import type { TaskEdge } from "@/domain/work/task-dependency";
import type { GoalChange } from "@/domain/work/goal";
import type { Priority } from "@/domain/work/task";
import type { TaskWrite } from "@/domain/work/task-update";

export type Clock = { now(): Date };

export type MembershipReader = {
  findRole(organizationId: string, userId: string): Promise<Role | null>;
  allAreMembers(organizationId: string, userIds: string[]): Promise<boolean>;
};

export type WorkCatalog = {
  organizationIdForList(listId: string): Promise<string | null>;
  organizationIdForTask(taskId: string): Promise<string | null>;
  listStatus(statusId: string): Promise<{ id: string; listId: string; category: StatusCategory } | null>;
  firstStatusId(listId: string): Promise<string | null>;
  parentTask(parentId: string): Promise<{ id: string; listId: string } | null>;
  taskIsActiveInOrganization(organizationId: string, taskId: string): Promise<boolean>;
};

export type ActivityWrite = {
  taskId: string;
  orgId: string;
  actorId: string;
  action: string;
  details: string;
};

export type LoadedTask = {
  id: string;
  title: string;
  priority: Priority;
  statusId: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  estimateMin: number | null;
  listId: string;
  assigneeIds: string[];
};

export type TaskStore = {
  maxSortOrder(listId: string, parentId: string | null): Promise<number | null>;
  insert(input: {
    listId: string;
    title: string;
    description: string | null;
    priority: Priority;
    statusId: string | null;
    parentId: string | null;
    dueDate: Date | null;
    startDate: Date | null;
    tags: string[];
    sortOrder: number;
    creatorId: string;
    assigneeIds: string[];
    activity: Omit<ActivityWrite, "taskId">;
  }): Promise<{ id: string; title: string }>;
  load(taskId: string): Promise<LoadedTask | null>;
  save(taskId: string, data: TaskWrite, assigneeIds: string[] | undefined, activity: ActivityWrite | null): Promise<void>;
};

export type TimeEntryRecord = {
  id: string;
  organizationId: string;
  userId: string;
  taskId: string | null;
  workDate: Date;
  minutes: number;
  note: string;
  createdAt: Date;
  updatedAt: Date;
};

export type TimeEntryStore = {
  insert(input: {
    organizationId: string;
    userId: string;
    taskId: string | null;
    workDate: Date;
    minutes: number;
    note: string;
  }): Promise<TimeEntryRecord>;
};

export type GoalRecord = {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  dueDate: Date | null;
  archived: boolean;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type GoalStore = {
  find(organizationId: string, goalId: string, archived: boolean): Promise<GoalRecord | null>;
  save(goalId: string, change: GoalChange): Promise<GoalRecord>;
};

export type DependencyRecord = {
  id: string;
  blockerId: string;
  blockedId: string;
};

export type DependencyStore = {
  /** Re-reads the org graph and inserts the edge in one transaction. */
  commitLink(organizationId: string, plan: (edges: TaskEdge[]) => Result<TaskEdge>): Promise<Result<DependencyRecord>>;
  unlink(edge: TaskEdge): Promise<void>;
};

export type WorkPorts = {
  clock: Clock;
  memberships: MembershipReader;
  catalog: WorkCatalog;
  tasks: TaskStore;
  timeEntries: TimeEntryStore;
  goals: GoalStore;
  dependencies: DependencyStore;
};
