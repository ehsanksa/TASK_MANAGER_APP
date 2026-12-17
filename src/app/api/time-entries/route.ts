import { NextResponse } from "next/server";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorStatus } from "@/interfaces/http/domain-error";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minutes: z.number().int().min(1).max(1440),
  note: z.string().trim().max(500).optional(),
  taskId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid time entry" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const logged = await work.logTime({
    organizationId: parsed.data.orgId,
    actorId: access.session.user.id,
    workDate: parsed.data.workDate,
    minutes: parsed.data.minutes,
    note: parsed.data.note,
    taskId: parsed.data.taskId,
  });
  if (!logged.ok) {
    return NextResponse.json({ error: logged.error.message }, { status: domainErrorStatus(logged.error) });
  }
  return NextResponse.json(logged.value, { status: 201 });
}
