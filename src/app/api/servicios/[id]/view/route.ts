import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isDemoReadOnly } from "@/lib/demo-mode";
import { getServiceViewData } from "@/lib/service-view";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const id = parseInt((await params).id, 10);
    if (Number.isNaN(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const tree = new URL(request.url).searchParams.get("tree") === "1";
    const data = await getServiceViewData(id, { tree });
    if (!data) {
      return NextResponse.json({ error: "Servicio no encontrado" }, { status: 404 });
    }

    const response = NextResponse.json(data);
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener vista de servicio:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: "Error al obtener vista de servicio", detail }, { status: 500 });
  }
}
