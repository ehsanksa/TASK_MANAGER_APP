import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

async function userSessionPayload(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      memberships: {
        include: { organization: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user) return null;
  const primary = user.memberships[0];
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    orgId: primary?.organizationId,
    orgSlug: primary?.organization.slug,
    role: primary?.role,
    passwordHash: user.passwordHash,
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await userSessionPayload(parsed.data.email);
        if (!user?.passwordHash) return null;

        const valid = await compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          orgId: user.orgId,
          orgSlug: user.orgSlug,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.orgId = (user as { orgId?: string }).orgId;
        token.orgSlug = (user as { orgSlug?: string }).orgSlug;
        token.role = (user as { role?: string }).role;
      }
      if (trigger === "update" && session) {
        token.orgId = session.orgId ?? token.orgId;
        token.orgSlug = session.orgSlug ?? token.orgSlug;
        token.role = session.role ?? token.role;
      }
      if (!token.id) return token;
      const account = await prisma.user.findUnique({
        where: { id: token.id as string },
        select: { id: true, tokenVersion: true },
      });
      if (!account) return null;
      const presented = typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      if (presented !== account.tokenVersion) return null;
      token.tokenVersion = account.tokenVersion;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.orgId = token.orgId as string | undefined;
        session.user.orgSlug = token.orgSlug as string | undefined;
        session.user.role = token.role as string | undefined;
      }
      return session;
    },
  },
});
