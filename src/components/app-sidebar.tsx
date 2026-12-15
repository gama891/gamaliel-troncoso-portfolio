"use client";

import {
  ClipboardList,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";


export const menuItems = [
  {
    title: "Inicio de la demo",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Servicios",
    url: "/servicios",
    icon: ClipboardList,
  },
  {
    title: "Pacientes",
    url: "/pacientes",
    icon: Users,
  },
  {
    title: "Reportes",
    url: "/reportes",
    icon: FileText,
  },
  {
    title: "Configuración",
    url: "/configuracion",
    icon: Settings,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const closeMenu = () => setOpenMobile(false);

  return (
    <Sidebar>
      <SidebarHeader className="flex min-h-20 justify-center border-b border-sidebar-border px-4">
        <Link href="/dashboard" onClick={closeMenu} className="flex items-center gap-3 rounded-lg focus-visible:outline-sidebar-ring">
          <div className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <HeartPulse aria-hidden="true" className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-semibold tracking-tight">Hilo Asistencial</span>
            <span className="text-xs text-sidebar-foreground/75">Gestión clínica</span>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-3 pt-4">
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/70">Navegación</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.url || pathname.startsWith(item.url + "/");
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive} className="h-10 gap-3 rounded-lg px-3 text-sm data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground">
                      <Link href={item.url} onClick={closeMenu} aria-current={pathname === item.url ? "page" : undefined}>
                        <Icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <a className="rounded-lg px-3 py-2 text-sm text-sidebar-foreground underline-offset-4 hover:bg-sidebar-accent hover:underline" href="/#experiencia">
          Volver al portafolio
        </a>
      </SidebarFooter>
    </Sidebar>
  );
}
