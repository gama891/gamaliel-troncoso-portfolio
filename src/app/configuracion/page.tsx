"use client";

export const dynamic = "force-dynamic";

import { Database, ListTodo, Settings, Users, Workflow } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppLayout } from "@/components/app-layout";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";

export default function ConfiguracionPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Cargando...</p>
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  const configSections = [
    {
      title: "Definiciones de Servicios",
      description:
        "Consulta y crea plantillas con un tipo de servicio, un título por defecto y una plantilla padre opcional.",
      icon: ListTodo,
      href: "/configuracion/servicios",
      color: "text-blue-600",
      iconBg: "bg-blue-100 dark:bg-blue-950",
      example: "Ej: Cirugía → Cirugía General → Apendicectomía",
    },
    {
      title: "Tipos y campos",
      description:
        "Consulta los tipos de atención y los campos que aparecen al ingresar registros.",
      icon: Database,
      href: "/configuracion/catalogos#tipos",
      color: "text-green-600",
      iconBg: "bg-green-100 dark:bg-green-950",
      example: "Ej: Cirugía, Consulta, Examen, Procedimiento",
    },
    {
      title: "Estados y Prioridades",
      description:
        "Revisa los estados y niveles de urgencia disponibles.",
      icon: Settings,
      href: "/configuracion/catalogos#estados",
      color: "text-purple-600",
      iconBg: "bg-purple-100 dark:bg-purple-950",
      example: "Ej: Urgente, Alta, Media, Baja",
    },
    {
      title: "Diseñador de flujos",
      description:
        "Diseña un flujo de trabajo y exporta el borrador como JSON.",
      icon: Workflow,
      href: "/configuracion/workflows",
      color: "text-orange-600",
      iconBg: "bg-orange-100 dark:bg-orange-950",
      example: "Ej: Pendiente → En Proceso → Completado",
    },
    {
      title: "Equipos de Trabajo",
      description:
        "Gestiona los equipos de trabajo asignados a los servicios. Crea equipos con médicos, enfermeros y otros profesionales.",
      icon: Users,
      href: "/configuracion/equipos",
      color: "text-teal-600",
      iconBg: "bg-teal-100 dark:bg-teal-950",
      example: "Ej: Equipo Quirúrgico A, Equipo de Anestesia",
    },
  ];

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Configuración</h1>
          <p className="text-muted-foreground mt-1">
            Gestiona la configuración del sistema y define cómo funcionan los servicios
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {configSections.map((section) => {
            const Icon = section.icon;
            return (
              <Link key={section.href} href={section.href}>
                <Card
                  className="
                    h-full cursor-pointer
                    bg-card
                    border border-border
                    hover:border-primary/50
                    hover:shadow-md
                    transition-all
                  "
                >
                  <CardHeader>
                    <div className="flex items-start gap-3 mb-3">
                      <div className={`p-2 rounded-lg border border-current/20`}>
                        <Icon className={`h-5 w-5 ${section.color}`} />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="mb-2">{section.title}</CardTitle>
                        <CardDescription className="text-sm leading-relaxed mb-3">
                          {section.description}
                        </CardDescription>
                        {section.example && (
                          <div className="mt-3 pt-3 border-t border-border/50">
                            <p className="text-xs text-muted-foreground italic">
                              💡 {section.example}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
