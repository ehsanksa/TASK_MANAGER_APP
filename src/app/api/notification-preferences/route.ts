import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NOTIFICATION_ROWS, parseNotificationPrefs } from "@/lib/notification-prefs";

const pref = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
});

const schema = z.object({
  assigned: pref,
  updated: pref,
  mention: pref,
  comment: pref,
  due: pref,
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { notificationPrefs: true },
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    rows: NOTIFICATION_ROWS,
    prefs: parseNotificationPrefs(user.notificationPrefs),
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { notificationPrefs: JSON.stringify(parsed.data) },
  });
  return NextResponse.json({ prefs: parsed.data });
}
