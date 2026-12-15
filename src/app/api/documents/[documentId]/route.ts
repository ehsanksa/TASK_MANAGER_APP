import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const patchSchema = z.object({
  orgId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().max(100000).optional(),
  archived: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ documentId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { documentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid document" }, { status: 400 });
  }

  const action = parsed.data.archived ? "delete" : "edit";
  const access = await requireOrgMembership(parsed.data.orgId, action);
  if ("error" in access) return access.error;

  const existing = await prisma.document.findFirst({
    where: {
      id: documentId,
      organizationId: parsed.data.orgId,
      archived: parsed.data.archived === false ? true : false,
    },
  });
  if (!existing) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  const document = await prisma.document.update({
    where: { id: documentId },
    data: {
      title: parsed.data.title,
      body: parsed.data.body,
      archived: parsed.data.archived,
    },
  });
  return NextResponse.json(document);
}
