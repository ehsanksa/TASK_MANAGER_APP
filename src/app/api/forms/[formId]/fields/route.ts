import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  label: z.string().trim().min(1).max(200),
  required: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ formId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { formId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid question" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;

  const form = await prisma.form.findFirst({
    where: { id: formId, organizationId: parsed.data.orgId, archived: false },
    include: { _count: { select: { fields: true } } },
  });
  if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });

  const field = await prisma.formField.create({
    data: {
      formId,
      label: parsed.data.label,
      required: parsed.data.required ?? false,
      sortOrder: form._count.fields,
    },
  });
  return NextResponse.json(field, { status: 201 });
}
