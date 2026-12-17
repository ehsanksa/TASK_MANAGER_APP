import { createTask } from "@/application/work/create-task";
import { linkTasks, unlinkTasks } from "@/application/work/link-tasks";
import { logTime } from "@/application/work/log-time";
import type { Clock } from "@/application/work/ports";
import { reviseGoal } from "@/application/work/revise-goal";
import { updateTask } from "@/application/work/update-task";
import { createWorkPorts } from "@/infrastructure/persistence/work-ports";
import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@prisma/client";

/** Binds work use cases to Prisma. HTTP routes call `work`; tests build their own ports. */
export function createWorkServices(db: PrismaClient, clock?: Clock) {
  const ports = createWorkPorts(db, clock);
  return {
    createTask: (command: Parameters<typeof createTask>[1]) => createTask(ports, command),
    updateTask: (command: Parameters<typeof updateTask>[1]) => updateTask(ports, command),
    logTime: (command: Parameters<typeof logTime>[1]) => logTime(ports, command),
    reviseGoal: (command: Parameters<typeof reviseGoal>[1]) => reviseGoal(ports, command),
    linkTasks: (command: Parameters<typeof linkTasks>[1]) => linkTasks(ports, command),
    unlinkTasks: (command: Parameters<typeof unlinkTasks>[1]) => unlinkTasks(ports, command),
  };
}

export const work = createWorkServices(prisma);
