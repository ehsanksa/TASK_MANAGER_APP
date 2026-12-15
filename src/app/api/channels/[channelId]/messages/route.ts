import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  body: z.string().trim().min(1).max(4000),
});

type RouteContext = { params: Promise<{ channelId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { channelId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid message" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const channel = await prisma.channel.findFirst({
    where: { id: channelId, organizationId: parsed.data.orgId, archived: false },
  });
  if (!channel) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: {
        channelId,
        authorId: access.session.user.id,
        body: parsed.data.body,
      },
    });
    await tx.channel.update({ where: { id: channelId }, data: { updatedAt: new Date() } });
    return created;
  });

  return NextResponse.json(message, { status: 201 });
}
