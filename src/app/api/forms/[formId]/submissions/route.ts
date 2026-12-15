import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  answers: z.record(z.string(), z.string().max(4000)),
});

type RouteContext = { params: Promise<{ formId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { formId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid submission" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const form = await prisma.form.findFirst({
    where: { id: formId, organizationId: parsed.data.orgId, archived: false },
    include: { fields: { orderBy: { sortOrder: "asc" } } },
  });
  if (!form) return NextResponse.json({ error: "Form not found" }, { status: 404 });
  if (!form.fields.length) {
    return NextResponse.json({ error: "Add a question before submitting" }, { status: 400 });
  }

  const answers: Record<string, string> = {};
  for (const field of form.fields) {
    const value = (parsed.data.answers[field.id] || "").trim();
    if (field.required && !value) {
      return NextResponse.json({ error: `${field.label} is required` }, { status: 400 });
    }
    answers[field.id] = value;
  }

  const submission = await prisma.formSubmission.create({
    data: {
      formId,
      answers: JSON.stringify(answers),
      submitterId: access.session.user.id,
    },
  });
  return NextResponse.json(submission, { status: 201 });
}
