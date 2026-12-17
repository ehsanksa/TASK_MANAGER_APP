import { afterAll, beforeEach, expect, test } from "vitest";
import { createTask } from "@/application/work/create-task";
import { linkTasks } from "@/application/work/link-tasks";
import { logTime } from "@/application/work/log-time";
import { reviseGoal } from "@/application/work/revise-goal";
import { updateTask } from "@/application/work/update-task";
import { createWorkPorts } from "@/infrastructure/persistence/work-ports";
import { db, resetDatabase } from "./database";
import { seedWorkspace } from "./seed";

const now = new Date("2026-06-01T12:00:00.000Z");
const ports = createWorkPorts(db, { now: () => now });

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await db.$disconnect();
});

test("creates a task in the list, then completes it", async () => {
  const { user, org, list, todo, done } = await seedWorkspace();

  const created = await createTask(ports, {
    organizationId: org.id,
    actorId: user.id,
    listId: list.id,
    title: "  Write the brief  ",
    source: "app",
  });
  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const stored = await db.task.findUnique({ where: { id: created.value.id } });
  expect(stored?.title).toBe("Write the brief");
  expect(stored?.statusId).toBe(todo.id);
  expect(stored?.sortOrder).toBe(0);
  expect(stored?.completedAt).toBeNull();

  const completed = await updateTask(ports, {
    taskId: created.value.id,
    organizationId: org.id,
    actorId: user.id,
    source: "app",
    patch: { statusId: done.id },
    activitySnapshot: { statusId: done.id },
  });
  expect(completed.ok).toBe(true);
  if (!completed.ok) return;
  expect(completed.value.statusChanged).toBe(true);

  const finished = await db.task.findUnique({ where: { id: created.value.id } });
  expect(finished?.completedAt?.toISOString()).toBe(now.toISOString());
  const activity = await db.activity.findFirst({ where: { taskId: created.value.id, action: "updated" } });
  expect(activity?.details).toContain("status");
});

test("refuses guests, outsiders, and lists from another organization", async () => {
  const { org, list } = await seedWorkspace({ email: "owner@example.com" });
  const guest = await db.user.create({
    data: { email: "guest@example.com", name: "Guest", passwordHash: "hash" },
  });
  await db.membership.create({
    data: { userId: guest.id, organizationId: org.id, role: "EXTERNAL_GUEST" },
  });
  const outsider = await db.user.create({
    data: { email: "outsider@example.com", name: "Outsider", passwordHash: "hash" },
  });

  const guestResult = await createTask(ports, {
    organizationId: org.id,
    actorId: guest.id,
    listId: list.id,
    title: "Nope",
    source: "app",
  });
  expect(guestResult.ok).toBe(false);
  if (!guestResult.ok) expect(guestResult.error.code).toBe("forbidden");

  const owner = await db.membership.findFirst({ where: { organizationId: org.id, role: "ORG_OWNER" } });
  const assigned = await createTask(ports, {
    organizationId: org.id,
    actorId: owner!.userId,
    listId: list.id,
    title: "Assigned",
    assigneeIds: [outsider.id],
    source: "app",
  });
  expect(assigned.ok).toBe(false);
  if (!assigned.ok) expect(assigned.error.code).toBe("assignees_not_members");

  const other = await seedWorkspace({ email: "other@example.com" });
  const crossed = await createTask(ports, {
    organizationId: org.id,
    actorId: owner!.userId,
    listId: other.list.id,
    title: "Wrong list",
    source: "app",
  });
  expect(crossed.ok).toBe(false);
  if (!crossed.ok) expect(crossed.error.code).toBe("list_not_found");
});

test("logs time against an active task and rejects a task from elsewhere", async () => {
  const { user, org, list } = await seedWorkspace();
  const created = await createTask(ports, {
    organizationId: org.id,
    actorId: user.id,
    listId: list.id,
    title: "Design",
    source: "app",
  });
  if (!created.ok) throw new Error(created.error.message);

  const logged = await logTime(ports, {
    organizationId: org.id,
    actorId: user.id,
    workDate: "2026-06-01",
    minutes: 90,
    note: "sketch",
    taskId: created.value.id,
  });
  expect(logged.ok).toBe(true);
  if (!logged.ok) return;
  expect(logged.value.minutes).toBe(90);
  expect(logged.value.workDate.toISOString()).toBe("2026-06-01T00:00:00.000Z");

  const other = await seedWorkspace({ email: "other-time@example.com" });
  const foreign = await createTask(ports, {
    organizationId: other.org.id,
    actorId: other.user.id,
    listId: other.list.id,
    title: "Elsewhere",
    source: "app",
  });
  if (!foreign.ok) throw new Error(foreign.error.message);
  const rejected = await logTime(ports, {
    organizationId: org.id,
    actorId: user.id,
    workDate: "2026-06-01",
    minutes: 30,
    taskId: foreign.value.id,
  });
  expect(rejected.ok).toBe(false);
  if (!rejected.ok) expect(rejected.error.code).toBe("task_not_found");
});

test("revises a goal and keeps an impossible day out of the database", async () => {
  const { user, org } = await seedWorkspace();
  const goal = await db.goal.create({
    data: { organizationId: org.id, title: "Ship", target: 4, current: 0, ownerId: user.id },
  });

  const revised = await reviseGoal(ports, {
    organizationId: org.id,
    goalId: goal.id,
    actorId: user.id,
    current: 1,
    dueDate: "2026-12-01",
  });
  expect(revised.ok).toBe(true);
  if (!revised.ok) return;
  expect(revised.value.current).toBe(1);
  expect(revised.value.dueDate?.toISOString()).toBe("2026-12-01T00:00:00.000Z");

  const invalid = await reviseGoal(ports, {
    organizationId: org.id,
    goalId: goal.id,
    actorId: user.id,
    dueDate: "2026-02-31",
  });
  expect(invalid.ok).toBe(false);
  const unchanged = await db.goal.findUnique({ where: { id: goal.id } });
  expect(unchanged?.dueDate?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
});

test("links tasks and refuses a cycle", async () => {
  const { user, org, list } = await seedWorkspace();
  const titles = ["A", "B", "C"];
  const ids: string[] = [];
  for (const title of titles) {
    const created = await createTask(ports, {
      organizationId: org.id,
      actorId: user.id,
      listId: list.id,
      title,
      source: "app",
    });
    if (!created.ok) throw new Error(created.error.message);
    ids.push(created.value.id);
  }

  const first = await linkTasks(ports, {
    organizationId: org.id,
    actorId: user.id,
    blockerId: ids[0],
    blockedId: ids[1],
  });
  const second = await linkTasks(ports, {
    organizationId: org.id,
    actorId: user.id,
    blockerId: ids[1],
    blockedId: ids[2],
  });
  expect(first.ok).toBe(true);
  expect(second.ok).toBe(true);

  const cycle = await linkTasks(ports, {
    organizationId: org.id,
    actorId: user.id,
    blockerId: ids[2],
    blockedId: ids[0],
  });
  expect(cycle.ok).toBe(false);
  if (!cycle.ok) expect(cycle.error.code).toBe("dependency_cycle");
  expect(await db.taskDependency.count()).toBe(2);

  const self = await linkTasks(ports, {
    organizationId: org.id,
    actorId: user.id,
    blockerId: ids[0],
    blockedId: ids[0],
  });
  expect(self.ok).toBe(false);
  if (!self.ok) expect(self.error.code).toBe("self_dependency");
});

test("rejects an inverted schedule, keeps an old one editable, and retargets status on a list move", async () => {
  const { user, org, space, list, todo } = await seedWorkspace();
  const other = await db.list.create({ data: { spaceId: space.id, name: "Later" } });
  const queued = await db.status.create({
    data: { listId: other.id, name: "Queued", category: "NOT_STARTED", sortOrder: 0 },
  });

  const inverted = await createTask(ports, {
    organizationId: org.id,
    actorId: user.id,
    listId: list.id,
    title: "Backwards",
    startDate: "2026-06-10",
    dueDate: "2026-06-01",
    source: "app",
  });
  expect(inverted.ok).toBe(false);
  if (!inverted.ok) expect(inverted.error.code).toBe("invalid_schedule");

  const created = await createTask(ports, {
    organizationId: org.id,
    actorId: user.id,
    listId: list.id,
    title: "Plan",
    source: "app",
  });
  if (!created.ok) throw new Error(created.error.message);
  await db.task.update({
    where: { id: created.value.id },
    data: {
      startDate: new Date("2026-06-10T00:00:00.000Z"),
      dueDate: new Date("2026-06-01T00:00:00.000Z"),
    },
  });
  const renamed = await updateTask(ports, {
    taskId: created.value.id,
    organizationId: org.id,
    actorId: user.id,
    source: "app",
    patch: { title: "Plan revised" },
    activitySnapshot: { title: "Plan revised" },
  });
  expect(renamed.ok).toBe(true);

  const moved = await updateTask(ports, {
    taskId: created.value.id,
    organizationId: org.id,
    actorId: user.id,
    source: "app",
    patch: { listId: other.id },
    activitySnapshot: { listId: other.id },
  });
  expect(moved.ok).toBe(true);
  const stored = await db.task.findUnique({ where: { id: created.value.id } });
  expect(stored?.listId).toBe(other.id);
  expect(stored?.statusId).toBe(queued.id);
  expect(stored?.statusId).not.toBe(todo.id);
});

test("lets an API key create a task after its creator has left the organization", async () => {
  const { org, list } = await seedWorkspace({ email: "owner-api@example.com" });
  const former = await db.user.create({
    data: { email: "former@example.com", name: "Former", passwordHash: "hash" },
  });
  const created = await createTask(ports, {
    organizationId: org.id,
    actorId: former.id,
    listId: list.id,
    title: "Imported",
    source: "api",
  });
  expect(created.ok).toBe(true);
  if (!created.ok) return;
  const stored = await db.task.findUnique({ where: { id: created.value.id } });
  expect(stored?.creatorId).toBe(former.id);
});
