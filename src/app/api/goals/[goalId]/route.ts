import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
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

function utcDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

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

  const existing = await prisma.goal.findFirst({
    where: {
      id: goalId,
      organizationId: parsed.data.orgId,
      archived: parsed.data.archived === false ? true : false,
    },
  });
  if (!existing) return NextResponse.json({ error: "Goal not found" }, { status: 404 });

  let dueDate: Date | null | undefined;
  if (parsed.data.dueDate === null) dueDate = null;
  if (typeof parsed.data.dueDate === "string") {
    dueDate = utcDate(parsed.data.dueDate);
    if (!dueDate) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  const goal = await prisma.goal.update({
    where: { id: goalId },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      target: parsed.data.target,
      current: parsed.data.current,
      unit: parsed.data.unit,
      dueDate,
      archived: parsed.data.archived,
    },
  });
  return NextResponse.json(goal);
}
