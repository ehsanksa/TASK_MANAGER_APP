import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { passwordIssue } from "@/domain/identity/password";
import { AUTH_LIMITS, clientAddress, takeAuthAttempt } from "@/infrastructure/security/auth-attempts";
import { hashApiKey } from "@/infrastructure/security/api-key-codec";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  token: z.string().min(20),
  password: z.string(),
});

export async function POST(request: Request) {
  const allowed = takeAuthAttempt(
    `reset:${clientAddress(request)}`,
    AUTH_LIMITS.reset.limit,
    AUTH_LIMITS.reset.windowMs
  );
  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  const issue = parsed.success ? passwordIssue(parsed.data.password) : "Invalid password";
  if (!parsed.success || issue) {
    return NextResponse.json({ error: issue || "Invalid password" }, { status: 400 });
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token: hashApiKey(parsed.data.token) },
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
