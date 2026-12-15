"use client";

import { authClient } from "@/lib/auth-client";

export function UserInfo() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <p className="text-zinc-600 dark:text-zinc-400">Cargando...</p>;
  if (!session?.user) return null;

  return (
    <div className="flex items-center gap-4">
      <span className="text-sm text-zinc-600 dark:text-zinc-400">
        {session.user.name ?? session.user.email}
      </span>
      <button
        type="button"
        onClick={() =>
          authClient.signOut({
            fetchOptions: {
              onSuccess: () => {
                window.location.href = "/sign-in";
              },
            },
          })
        }
        className="px-4 py-2 text-sm bg-zinc-200 dark:bg-zinc-800 text-black dark:text-zinc-50 rounded hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
