import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const RESET_OK = { ok: true };

const schema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return NextResponse.json(RESET_OK);

  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000);
  const origin = (process.env.AUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
  await prisma.verificationToken.deleteMany({ where: { identifier: email } });
  await prisma.verificationToken.create({
    data: { identifier: email, token, expires },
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
