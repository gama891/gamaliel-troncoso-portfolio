"use client";

import { usePathname } from "next/navigation";
import { AppSidebar, menuItems } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const section = menuItems.find(({ url }) => pathname === url || pathname.startsWith(url + "/"));

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <a href="#contenido-pabellon" className="sr-only focus:not-sr-only focus:absolute focus:z-40 focus:bg-card focus:p-3">Saltar al contenido</a>
        <header className="sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b bg-card px-4 sm:px-8">
          <SidebarTrigger className="shrink-0 border border-border" />
          <span className="min-w-0 truncate text-sm font-semibold">{section?.title ?? "Hilo Asistencial"}</span>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {process.env.NEXT_PUBLIC_DEMO_READ_ONLY === "1" ? "Demo de solo lectura" : "Modo demo"}
            </span>
            <a
              href="/#experiencia"
              className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline sm:text-sm"
            >
              Portafolio
            </a>
            <ThemeToggle />
          </div>
        </header>
        <div id="contenido-pabellon" tabIndex={-1} className="pabellon-content mx-auto w-full min-w-0 max-w-screen-2xl scroll-mt-20 px-4 py-6 sm:px-8 sm:py-9">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
