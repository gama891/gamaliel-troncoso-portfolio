import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoReadOnly } from "@/lib/demo-mode";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const resolvedParams = await Promise.resolve(params);
    const id = parseInt(resolvedParams.id, 10);

    if (Number.isNaN(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const result = await db.execute(sql`
      with recursive chain as (
        select id, title, key, parent_id, 0 as depth
        from service
        where id = ${id}
        union all
        select parent.id, parent.title, parent.key, parent.parent_id, chain.depth + 1
        from service parent
        inner join chain on parent.id = chain.parent_id
        where chain.depth < 10
      )
      select id, title, key
      from chain
      order by depth desc
    `);

    const rows =
      (result as unknown as { rows?: Array<{ id: number; title: string; key: string }> }).rows ??
      [];

    const response = NextResponse.json(rows);
    if (isDemoReadOnly()) {
      response.headers.set("Cache-Control", "private, max-age=30");
    }
    return response;
  } catch (error) {
    console.error("Error al obtener ancestros:", error);
    return NextResponse.json({ error: "Error al obtener ancestros" }, { status: 500 });
  }
}
