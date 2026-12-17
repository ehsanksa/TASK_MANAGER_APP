import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish, invalidBody } from "@/lib/api-keys";
import { writeAudit } from "@/lib/audit";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { clampLimit, slicePage, toPublicTimeEntry } from "@/lib/public-resources";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

const createSchema = z.object({
  workDate: day,
  minutes: z.number().int().min(1).max(1440),
  note: z.string().trim().max(500).optional(),
  taskId: z.string().min(1).nullable().optional(),
  userId: z.string().min(1).optional(),
});

function utcDate(value: string) {
  const [year, month, dayOfMonth] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== dayOfMonth) {
    return null;
  }
  return date;
}

async function memberUserId(organizationId: string, userId: string) {
  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    select: { userId: true },
  });
  return membership?.userId ?? null;
}

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "time:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");
  const taskId = searchParams.get("taskId");
  const userId = searchParams.get("userId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const orgId = access.key.organizationId;

  const fromDate = from ? utcDate(from) : null;
  const toDate = to ? utcDate(to) : null;
  if ((from && !fromDate) || (to && !toDate)) {
    return finish(access, request, 400, apiError("Dates must be YYYY-MM-DD", "bad_request"));
  }
  if (fromDate && toDate && fromDate > toDate) {
    return finish(access, request, 400, apiError("from must be on or before to", "bad_request"));
  }
  if (userId && !(await memberUserId(orgId, userId))) {
    return finish(access, request, 400, apiError("User is not a member of this organization", "bad_request"));
  }
  if (taskId) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, ...activeOrgTaskWhere(orgId) },
      select: { id: true },
    });
    if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));
  }

  const where: Prisma.TimeEntryWhereInput = {
    organizationId: orgId,
    ...(userId ? { userId } : {}),
    ...(taskId ? { taskId } : {}),
    ...(fromDate || toDate
      ? { workDate: { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lte: toDate } : {}) } }
      : {}),
  };

  if (cursor) {
    const current = await prisma.timeEntry.findFirst({
      where: { id: cursor, organizationId: orgId },
      select: { id: true, workDate: true },
    });
    if (!current) return finish(access, request, 400, apiError("Invalid cursor", "bad_request"));
    where.AND = [
      {
        OR: [
          { workDate: { lt: current.workDate } },
          { workDate: current.workDate, id: { lt: current.id } },
        ],
      },
    ];
  }

  const rows = await prisma.timeEntry.findMany({
    where,
    orderBy: [{ workDate: "desc" }, { id: "desc" }],
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    timeEntries: page.map(toPublicTimeEntry),
    nextCursor,
  });
}

export async function POST(request: Request) {
  const access = await authorizeApiKey(request, "time:write");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return finish(access, request, 400, invalidBody(parsed.error));
  }

  const workDate = utcDate(parsed.data.workDate);
  if (!workDate) return finish(access, request, 400, apiError("Invalid date", "bad_request"));

  const orgId = access.key.organizationId;
  const userId = parsed.data.userId ?? access.key.createdById;
  if (!(await memberUserId(orgId, userId))) {
    return finish(access, request, 400, apiError("User is not a member of this organization", "bad_request"));
  }

  if (parsed.data.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: parsed.data.taskId, ...activeOrgTaskWhere(orgId) },
      select: { id: true },
    });
    if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));
  }

  const entry = await prisma.timeEntry.create({
    data: {
      organizationId: orgId,
      userId,
      taskId: parsed.data.taskId ?? null,
      workDate,
      minutes: parsed.data.minutes,
      note: parsed.data.note ?? "",
    },
  });

  await writeAudit({
    organizationId: orgId,
    actorId: access.key.createdById,
    action: "time_entry.created",
    targetType: "time_entry",
    targetId: entry.id,
    metadata: { apiKeyId: access.key.id, userId, minutes: entry.minutes },
  });

  return finish(access, request, 201, { timeEntry: toPublicTimeEntry(entry) });
}
