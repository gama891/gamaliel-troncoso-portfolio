"use server";

import { auth } from "@/lib/auth";

export async function signUpAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "");

  // Server-side: usa la API de Better Auth
  const res = await auth.api.signUpEmail({
    body: { email, password, name },
    asResponse: true,
  });

  return res;
}
