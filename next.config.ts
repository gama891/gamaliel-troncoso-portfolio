import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  reactCompiler: true,
  serverExternalPackages: ["pdfkit", "fontkit", "pg", "drizzle-orm", "playwright"],
  // Deshabilitar generación estática para evitar errores con useSearchParams
  output: process.env.PORTFOLIO_BUNDLE === "1" ? undefined : "standalone",
  distDir: process.env.NEXT_BUILD_DIR ?? ".next",
  typescript: { tsconfigPath: "tsconfig.typecheck.json" },
  env: { NEXT_PUBLIC_DEMO_READ_ONLY: process.env.PORTFOLIO_BUNDLE === "1" ? "1" : "" },
  async redirects() {
    if (process.env.PORTFOLIO_BUNDLE !== "1") return [];
    return [
      ["/servicios/nuevo", "/servicios"],
      ["/servicios/:id/registros/nuevo", "/servicios/:id"],
      ["/pacientes/nuevo", "/pacientes"],
      ["/configuracion/equipos/nuevo", "/configuracion/equipos"],
      ["/configuracion/servicios/nuevo", "/configuracion/servicios"],
    ].map(([source, destination]) => ({ source, destination, permanent: false }));
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...(process.env.PORTFOLIO_BUNDLE === "1" ? [
          { source: "/", destination: "/portfolio.html" },
          { source: "/en", destination: "/en/index.html" },
          // GamaDass export: Next no sirve index.html de carpetas públicas con trailing slash.
          { source: "/gamadass", destination: "/gamadass/index.html" },
          { source: "/gamadass/", destination: "/gamadass/index.html" },
          ...[
            "cart",
            "checkout",
            "login",
            "signup",
            "pedidos",
            "pedidos/buscar",
            "terminos",
            "privacidad",
            "derechos",
            "category/oficina",
            "category/aseo-y-limpieza",
            "category/escolar",
            "category/tecnologia-y-electronica",
          ].flatMap((path) => [
            { source: `/gamadass/${path}`, destination: `/gamadass/${path}/index.html` },
            { source: `/gamadass/${path}/`, destination: `/gamadass/${path}/index.html` },
          ]),
          // Cada ficha ficticia tiene su propio HTML prerenderizado.
          {
            source: "/gamadass/products/:id([a-zA-Z0-9_-]+)",
            destination: "/gamadass/products/:id/index.html",
          },
          {
            source: "/gamadass/products/:id([a-zA-Z0-9_-]+)/",
            destination: "/gamadass/products/:id/index.html",
          },
        ] : []),
        { source: "/pabellon", destination: "/sign-in" },
      ],
    };
  },
  // Deshabilitar static optimization para páginas dinámicas
  skipTrailingSlashRedirect: true,
  skipProxyUrlNormalize: true,
};

export default nextConfig;
