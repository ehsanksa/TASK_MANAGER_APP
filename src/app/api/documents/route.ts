import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
});

export async function GET(request: Request) {
  const orgId = new URL(request.url).searchParams.get("orgId") || "";
  if (!orgId) return NextResponse.json({ error: "orgId is required" }, { status: 400 });

  const access = await requireOrgMembership(orgId, "view");
  if ("error" in access) return access.error;

  const documents = await prisma.document.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      author: { select: { id: true, name: true } },
    },
  });
  return NextResponse.json(documents);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid document" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const document = await prisma.document.create({
    data: {
      organizationId: parsed.data.orgId,
      title: parsed.data.title,
      authorId: access.session.user.id,
    },
  });
  return NextResponse.json(document, { status: 201 });
}
