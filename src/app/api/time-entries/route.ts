import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { activeOrgTaskWhere } from "@/lib/org-tasks";

const createSchema = z.object({
  orgId: z.string().min(1),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minutes: z.number().int().min(1).max(1440),
  note: z.string().trim().max(500).optional(),
  taskId: z.string().min(1).optional(),
});

function utcDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid time entry" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const workDate = utcDate(parsed.data.workDate);
  if (!workDate) return NextResponse.json({ error: "Invalid date" }, { status: 400 });

  if (parsed.data.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: parsed.data.taskId, ...activeOrgTaskWhere(parsed.data.orgId) },
      select: { id: true },
    });
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 400 });
  }

  const entry = await prisma.timeEntry.create({
    data: {
      organizationId: parsed.data.orgId,
      userId: access.session.user.id,
      taskId: parsed.data.taskId,
      workDate,
      minutes: parsed.data.minutes,
      note: parsed.data.note ?? "",
    },
  });
  return NextResponse.json(entry, { status: 201 });
}
