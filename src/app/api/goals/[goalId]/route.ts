import { NextResponse } from "next/server";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorStatus } from "@/interfaces/http/domain-error";
import { requireOrgMembership } from "@/lib/api-helpers";

const patchSchema = z.object({
  orgId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(4000).optional(),
  target: z.number().int().min(1).max(1000000).optional(),
  current: z.number().int().min(0).max(1000000).optional(),
  unit: z.string().trim().max(40).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  archived: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ goalId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { goalId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid goal" }, { status: 400 });
  }

  const action = parsed.data.archived ? "delete" : "edit";
  const access = await requireOrgMembership(parsed.data.orgId, action);
  if ("error" in access) return access.error;

  const revised = await work.reviseGoal({
    organizationId: parsed.data.orgId,
    goalId,
    actorId: access.session.user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    target: parsed.data.target,
    current: parsed.data.current,
    unit: parsed.data.unit,
    dueDate: parsed.data.dueDate,
    archived: parsed.data.archived,
  });
  if (!revised.ok) {
    return NextResponse.json({ error: revised.error.message }, { status: domainErrorStatus(revised.error) });
  }
  return NextResponse.json(revised.value);
}
