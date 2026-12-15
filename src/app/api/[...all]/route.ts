import { toNextJsHandler } from "better-auth/next-js";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Forzar Node.js runtime en lugar de Edge Runtime
export const runtime = "nodejs";

const handler = toNextJsHandler(auth);

type AuthRouteContext = { params: { all?: string[] } };
type NextRouteContext = { params: Promise<{ all: string[] }> };

async function handleRequest(method: "GET" | "POST", req: NextRequest, context: NextRouteContext) {


  try {
    const handlerFn = handler[method];
    if (!handlerFn) {
      throw new Error(`Handler method ${method} not found`);
    }
    await context.params;


    const response = await handlerFn(req);


    return response;
  } catch (error) {


    return new Response(
      JSON.stringify({
        error: "Internal Server Error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

export async function GET(req: NextRequest, context: NextRouteContext) {
  return handleRequest("GET", req, context);
}

export async function POST(req: NextRequest, context: NextRouteContext) {
  return handleRequest("POST", req, context);
}
