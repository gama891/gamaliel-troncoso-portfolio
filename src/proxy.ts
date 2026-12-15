import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  if (process.env.DEMO_PUBLIC_URL) {
    if (request.nextUrl.pathname === "/sign-up") {
      return NextResponse.redirect(new URL("/sign-in", process.env.DEMO_PUBLIC_URL));
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return NextResponse.json({ error: "La demo pública es de solo lectura." }, { status: 403 });
    }
  }
  // Solo proteger rutas de API, excluyendo /api/auth y /api/me/permissions
  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    !request.nextUrl.pathname.startsWith("/api/auth") &&
    request.nextUrl.pathname !== "/api/me/permissions" &&
    request.nextUrl.pathname !== "/api/health"
  ) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
  }

  return NextResponse.next();
}

// Configurar qué rutas deben pasar por el middleware
export const config = {
  matcher: ["/api/:path*", "/sign-up/:path*"],
};
