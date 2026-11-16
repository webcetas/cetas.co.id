import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "dev-only-change-this-secret";

const secret = new TextEncoder().encode(AUTH_SECRET);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host") || "";

  // 1. Admin & Protected API Auth Gate
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isProtectedAdminApi =
    pathname.startsWith("/api/admin/") &&
    !pathname.startsWith("/api/admin/finances") &&
    !pathname.startsWith("/api/admin/staff") &&
    !pathname.startsWith("/api/admin/tickets");

  if (isAdminPage || isProtectedAdminApi) {
    const token = request.cookies.get("cetas_session")?.value;

    if (!token) {
      if (isProtectedAdminApi) {
        return NextResponse.json(
          { success: false, error: "Akses ditolak: Silakan login terlebih dahulu." },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      const { payload } = await jwtVerify(token, secret);
      const role = String(payload.role || "").toUpperCase();

      if (role !== "SUPER_ADMIN" && role !== "ADMIN") {
        if (isProtectedAdminApi) {
          return NextResponse.json(
            { success: false, error: "Akses ditolak: Hanya Super Admin yang diizinkan." },
            { status: 403 }
          );
        }
        return NextResponse.redirect(new URL("/login?error=unauthorized", request.url));
      }
    } catch {
      const response = isProtectedAdminApi
        ? NextResponse.json(
            { success: false, error: "Sesi Anda telah kedaluwarsa. Silakan login kembali." },
            { status: 401 }
          )
        : NextResponse.redirect(new URL(`/login?next=${pathname}`, request.url));
      response.cookies.delete("cetas_session");
      return response;
    }
  }

  // 2. Katharekap-style Subdomain Routing
  // Skip static assets, Next.js internals, and APIs
  if (
    !pathname.startsWith("/_next") &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/login") &&
    !pathname.includes(".")
  ) {
    const hostWithoutPort = host.split(":")[0];
    const parts = hostWithoutPort.split(".");

    let subdomain: string | null = null;
    // Localhost: e.g. baravos.localhost:3000 -> parts = ["baravos", "localhost"]
    if (hostWithoutPort.endsWith("localhost") && parts.length > 1) {
      subdomain = parts[0];
    }
    // Production domain: e.g. baravos.cetas.co.id -> parts = ["baravos", "cetas", "co", "id"]
    else if (hostWithoutPort.endsWith("cetas.co.id") && parts.length >= 4) {
      subdomain = parts[0];
    }
    // Vercel deployment: e.g. baravos.xyz.vercel.app
    else if (hostWithoutPort.endsWith("vercel.app") && parts.length >= 4) {
      subdomain = parts[0];
    }

    if (
      subdomain &&
      !["www", "admin", "api", "app", "mail", "dev"].includes(subdomain.toLowerCase())
    ) {
      const targetSlug = subdomain.toLowerCase();
      // If user is accessing root or subpath of subdomain (e.g. baravos.localhost:3000/)
      // rewrite internally to /e/baravos
      if (!pathname.startsWith("/e/")) {
        const url = request.nextUrl.clone();
        url.pathname = `/e/${targetSlug}${pathname === "/" ? "" : pathname}`;
        return NextResponse.rewrite(url);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
