import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid whiteboard" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const whiteboard = await prisma.whiteboard.create({
    data: {
      organizationId: parsed.data.orgId,
      title: parsed.data.title,
      authorId: access.session.user.id,
    },
  });
  return NextResponse.json(whiteboard, { status: 201 });
}
