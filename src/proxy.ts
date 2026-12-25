import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { readBearer } from "@/lib/mobile-token";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLoginPage = pathname === "/login";
  const isPublicPage = [
    "/login",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/welcome",
    "/warque",
    "/kebijakan-privasi",
    "/ketentuan-penggunaan",
  ].includes(pathname);
  const secret = process.env.NEXTAUTH_SECRET;

  if (!secret) {
    if (isPublicPage) return NextResponse.next();
    if (pathname === "/") return NextResponse.redirect(new URL("/welcome", request.url));
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Login Google belum dikonfigurasi." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Android app requests carry their own token; the route's guard checks it.
  if (pathname.startsWith("/api/") && readBearer(request.headers.get("authorization"))) {
    return NextResponse.next();
  }

  const token = await getToken({ req: request, secret });
  const isAuthorized = Boolean(token?.email);

  if (isLoginPage) {
    return isAuthorized
      ? NextResponse.redirect(new URL("/chat", request.url))
      : NextResponse.next();
  }

  if (isPublicPage) return NextResponse.next();
  if (pathname === "/" && !isAuthorized) {
    return NextResponse.redirect(new URL("/welcome", request.url));
  }
  if (pathname === "/" && isAuthorized) {
    return NextResponse.redirect(new URL("/chat", request.url));
  }
  if (isAuthorized) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sesi login Google diperlukan." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", `${pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!api/auth|api/mobile/auth|api/mobile/version|api/cron|api/webhooks/wa-bot|_next/static|_next/image|favicon.ico|google6287481124700543\\.html$|taque-logo.jpg|taque-logo.png|taque-mark.png|manifest\\.json$|manifest\\.webmanifest$|sw\\.js$|offline\\.html$|offline\\.js$|icons/taque-180\\.png$|icons/taque-192\\.png$|icons/taque-512\\.png$|models/dyna-robot\\.glb$|models/dyna-robot-v2\\.glb$|models/dyna-celengan-webjs\\.js$|tutorial/|warque/).*)"],
};
