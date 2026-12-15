import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const patchSchema = z.object({
  orgId: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  archived: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ channelId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { channelId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid channel" }, { status: 400 });
  }

  const action = parsed.data.archived ? "delete" : "edit";
  const access = await requireOrgMembership(parsed.data.orgId, action);
  if ("error" in access) return access.error;

  const existing = await prisma.channel.findFirst({
    where: {
      id: channelId,
      organizationId: parsed.data.orgId,
      archived: parsed.data.archived === false ? true : false,
    },
  });
  if (!existing) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

  const channel = await prisma.channel.update({
    where: { id: channelId },
    data: {
      name: parsed.data.name,
      archived: parsed.data.archived,
    },
  });
  return NextResponse.json(channel);
}
