import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { passwordIssue } from "@/domain/identity/password";
import { AUTH_LIMITS, clientAddress, takeAuthAttempt } from "@/infrastructure/security/auth-attempts";
import { prisma } from "@/lib/prisma";
import { acceptInvitations } from "@/lib/invites";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  password: z.string(),
});

const READY = { ok: true };

export async function POST(request: NextRequest) {
  const allowed = takeAuthAttempt(
    `register:${clientAddress(request)}`,
    AUTH_LIMITS.register.limit,
    AUTH_LIMITS.register.windowMs
  );
  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  const issue = parsed.success ? passwordIssue(parsed.data.password) : "Invalid input";
  if (!parsed.success || issue) {
    return NextResponse.json({ error: issue || "Invalid input" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const passwordHash = await hash(parsed.data.password, 10);
  if (existing) return NextResponse.json(READY);

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash,
    },
    select: { id: true, email: true },
  });

  await acceptInvitations(user.id, email);
  return NextResponse.json(READY);
}
