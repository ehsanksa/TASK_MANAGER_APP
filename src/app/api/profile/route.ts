import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const profileSelect = {
  id: true,
  name: true,
  email: true,
  jobTitle: true,
  bio: true,
  theme: true,
  density: true,
  timezone: true,
} as const;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: profileSelect,
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(user);
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();

  const theme = ["light", "dark", "system"].includes(body.theme) ? body.theme : undefined;
  const density = ["compact", "comfortable", "spacious"].includes(body.density) ? body.density : undefined;

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name: body.name?.trim() || undefined,
      jobTitle: body.jobTitle ?? undefined,
      bio: body.bio ?? undefined,
      theme,
      density,
    },
    select: profileSelect,
  });

  return NextResponse.json(user);
}
