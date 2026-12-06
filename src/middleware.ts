import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
export async function middleware(req: NextRequest) {
  const isAdmin = req.nextUrl.pathname.startsWith("/admin");
  if (req.nextUrl.pathname === "/admin/login") return NextResponse.next();
  const cookie = isAdmin ? "bookit_admin_session" : "bookit_session";
  const loginPath = isAdmin ? "/admin/login" : "/login";
  try {
    const { payload } = await jwtVerify(req.cookies.get(cookie)?.value ?? "", new TextEncoder().encode(process.env.AUTH_SECRET!));
    if (isAdmin && (payload.kind !== "platform-admin" || typeof payload.aid !== "string")) {
      return NextResponse.redirect(new URL(loginPath, req.url));
    }
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL(loginPath, req.url));
  }
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*"] };
