import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ status: "ok", service: "pabellon" }, { headers });
  } catch {
    return NextResponse.json({ status: "unavailable", service: "pabellon" }, { status: 503, headers });
  }
}
