import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AUTH_LIMITS, clientAddress, takeAuthAttempt } from "@/infrastructure/security/auth-attempts";
import { hashApiKey } from "@/infrastructure/security/api-key-codec";
import { prisma } from "@/lib/prisma";

const RESET_OK = { ok: true };

const schema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const address = clientAddress(request);
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const allowed =
    takeAuthAttempt(`forgot:${address}`, AUTH_LIMITS.forgot.limit, AUTH_LIMITS.forgot.windowMs) &&
    takeAuthAttempt(`forgot-email:${email}`, AUTH_LIMITS.forgot.limit, AUTH_LIMITS.forgot.windowMs);
  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return NextResponse.json(RESET_OK);

  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000);
  const origin = (process.env.AUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
  await prisma.verificationToken.deleteMany({ where: { identifier: email } });
  await prisma.verificationToken.create({
    data: { identifier: email, token: hashApiKey(token), expires },
  });
  await prisma.outboundMessage.create({
    data: {
      toEmail: email,
      subject: "Reset your Task Manager password",
      body: `Choose a new password within one hour: ${origin}/auth/reset-password?token=${token}`,
    },
  });

  return NextResponse.json(RESET_OK);
}
