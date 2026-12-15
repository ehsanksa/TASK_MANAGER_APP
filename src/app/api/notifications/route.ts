import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orgId = request.nextUrl.searchParams.get("orgId");
  const tab = request.nextUrl.searchParams.get("tab") || "all";

  const now = new Date();
  const where: Prisma.NotificationWhereInput = {
    userId: session.user.id,
  };
  if (orgId) where.orgId = orgId;
  if (tab === "unread") where.read = false;
  if (tab === "archived") where.archived = true;
  else where.archived = false;
  if (tab === "mentions") where.type = "MENTION";
  if (tab === "assigned") where.type = "ASSIGNED";
  if (tab === "comments") where.type = "COMMENT";
  if (tab === "approvals") where.type = "APPROVAL";
  if (tab === "reminders") where.type = "REMINDER";
  if (tab === "snoozed") {
    where.snoozedUntil = { gt: now };
  } else if (tab !== "archived") {
    where.AND = [{ OR: [{ snoozedUntil: null }, { snoozedUntil: { lte: now } }] }];
  }

  const notifications = await prisma.notification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json(notifications);
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const ids: string[] = body.ids ?? (body.id ? [body.id] : []);
  if (!ids.length && !body.markAllRead) {
    return NextResponse.json({ error: "ids required" }, { status: 400 });
  }

  if (body.markAllRead) {
    await prisma.notification.updateMany({
      where: { userId: session.user.id, read: false },
      data: { read: true },
    });
    return NextResponse.json({ ok: true });
  }

  await prisma.notification.updateMany({
    where: { id: { in: ids }, userId: session.user.id },
    data: {
      ...(body.read !== undefined ? { read: body.read } : {}),
      ...(body.archived !== undefined ? { archived: body.archived } : {}),
      ...(body.snoozedUntil !== undefined
        ? { snoozedUntil: body.snoozedUntil ? new Date(body.snoozedUntil) : null }
        : {}),
    },
  });
  return NextResponse.json({ ok: true });
}
