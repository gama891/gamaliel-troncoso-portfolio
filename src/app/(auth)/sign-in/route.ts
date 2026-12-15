import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const host = request.headers.get("host");
  const allowedHosts = ["localhost:5173", "127.0.0.1:5173", "localhost:3002", "127.0.0.1:3002"];
  const publicUrl = process.env.DEMO_PUBLIC_URL ? new URL(process.env.DEMO_PUBLIC_URL) : null;
  if (!host || (publicUrl ? host !== publicUrl.host : !allowedHosts.includes(host))) {
    return new Response("Demo no disponible en este dominio.", { status: 404 });
  }

  const params = new URL(request.url).searchParams;
  const destination = new URL("/dashboard", publicUrl ?? `http://${host}`);
  if (params.get("caso") === "consulta") destination.searchParams.set("caso", "consulta");
  if (params.get("idioma") === "en") destination.searchParams.set("idioma", "en");
  const redirect = NextResponse.redirect(destination);
  redirect.headers.set("Cache-Control", "no-store");
  if (await auth.api.getSession({ headers: request.headers })) return redirect;

  const session = await auth.api.signInEmail({
    body: { email: "demo@hospital.cl", password: process.env.DEMO_ACCOUNT_PASSWORD || "demo123456" },
    asResponse: true,
  });
  if (!session.ok || !session.headers.getSetCookie().length) {
    return new Response("No se pudo abrir la sesión de demostración.", { status: 503 });
  }
  for (const cookie of session.headers.getSetCookie()) redirect.headers.append("Set-Cookie", cookie);
  return redirect;
}
