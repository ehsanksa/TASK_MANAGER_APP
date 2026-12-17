import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { AUTH_LIMITS, clientAddress, takeAuthAttempt } from "@/infrastructure/security/auth-attempts";
import { prisma } from "@/lib/prisma";

class LoginRateLimited extends CredentialsSignin {
  code = "rate_limited";
}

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
  session: { strategy: "jwt", maxAge: 60 * 60 * 12, updateAge: 5 * 60 },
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
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const allowed = takeAuthAttempt(
          `login:${clientAddress(request)}:${email}`,
          AUTH_LIMITS.login.limit,
          AUTH_LIMITS.login.windowMs
        );
        if (!allowed) throw new LoginRateLimited();

        const user = await userSessionPayload(email);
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
        token.orgId = user.orgId;
        token.orgSlug = user.orgSlug;
        token.role = user.role;
      }
      if (!token.id) return token;

      const requestedOrgId =
        trigger === "update" && session && typeof session.orgId === "string" ? session.orgId : token.orgId;

      const account = await prisma.user.findUnique({
        where: { id: token.id as string },
        select: { id: true, tokenVersion: true },
      });
      if (!account) return null;
      const presented = typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
      if (presented !== account.tokenVersion) return null;
      token.tokenVersion = account.tokenVersion;

      if (typeof requestedOrgId === "string" && requestedOrgId) {
        const membership = await prisma.membership.findUnique({
          where: {
            userId_organizationId: { userId: token.id as string, organizationId: requestedOrgId },
          },
          select: { role: true, organization: { select: { id: true, slug: true } } },
        });
        if (membership) {
          token.orgId = membership.organization.id;
          token.orgSlug = membership.organization.slug;
          token.role = membership.role;
        }
      }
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
