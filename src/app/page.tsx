import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function RootPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login");

  if (session.user.orgId) {
    redirect(`/app/${session.user.orgId}/home`);
  }

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });

  if (membership) redirect(`/app/${membership.organizationId}/home`);
  redirect("/onboarding/organization");
}
