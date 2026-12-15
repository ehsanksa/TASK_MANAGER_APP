import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const patchSchema = z.object({
  orgId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  archived: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ formId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { formId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid form" }, { status: 400 });
  }

  const action = parsed.data.archived ? "delete" : "edit";
  const access = await requireOrgMembership(parsed.data.orgId, action);
  if ("error" in access) return access.error;

  const existing = await prisma.form.findFirst({
    where: {
      id: formId,
      organizationId: parsed.data.orgId,
      archived: parsed.data.archived === false ? true : false,
    },
  });
  if (!existing) return NextResponse.json({ error: "Form not found" }, { status: 404 });

  const form = await prisma.form.update({
    where: { id: formId },
    data: { title: parsed.data.title, archived: parsed.data.archived },
  });
  return NextResponse.json(form);
}
