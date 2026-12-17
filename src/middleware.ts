import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const PUBLIC_PAGES = ["/auth/login", "/auth/register", "/auth/forgot-password", "/auth/reset-password"];

function isPublicPage(pathname: string) {
  return PUBLIC_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname === "/api/v1" ||
    pathname.startsWith("/api/v1/") ||
    pathname === "/docs" ||
    pathname.startsWith("/docs/")
  ) {
    return NextResponse.next();
  }
  const isPublicApi = pathname.startsWith("/api/auth/");
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  });

  if (!token && !isPublicApi && !isPublicPage(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  if (token && isPublicPage(pathname)) {
    const orgId = token.orgId as string | undefined;
    const url = request.nextUrl.clone();
    url.pathname = orgId ? `/app/${orgId}/home` : "/onboarding/organization";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
