"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    router.replace("/sign-in");
  }, [router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const nameEl = form.elements.namedItem("name");
    const emailEl = form.elements.namedItem("email");
    const passwordEl = form.elements.namedItem("password");
    const name = (nameEl as HTMLInputElement).value;
    const email = (emailEl as HTMLInputElement).value;
    const password = (passwordEl as HTMLInputElement).value;

    setIsPending(true);

    try {
      await authClient.signUp.email(
        {
          email,
          password,
          name,
          callbackURL: "/dashboard",
        },
        {
          onError: (ctx) => {
            alert(ctx.error.message);
            setIsPending(false);
          },
          onSuccess: () => {
            router.push("/dashboard");
          },
        }
      );
    } catch (error) {
      console.error(error);
      setIsPending(false);
    }
  }

  return null;
}
