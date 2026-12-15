import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  token: z.string().min(20),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/, "One uppercase letter")
    .regex(/[a-z]/, "One lowercase letter")
    .regex(/\d/, "One number"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid password" },
      { status: 400 }
    );
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: parsed.data.token },
  });
  if (!record || record.expires < new Date()) {
    return NextResponse.json({ error: "This reset link is invalid or has expired" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: record.identifier },
    select: { id: true, memberships: { select: { organizationId: true } } },
  });
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const passwordHash = await hash(parsed.data.password, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });
  await prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } });

  const organizations = user.memberships.length ? user.memberships : [{ organizationId: null }];
  await Promise.all(
    organizations.map((membership) =>
      writeAudit({
        organizationId: membership.organizationId,
        actorId: user.id,
        action: "password.reset",
        targetType: "user",
        targetId: user.id,
      })
    )
  );

  return NextResponse.json({ ok: true });
}
