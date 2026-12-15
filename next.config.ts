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
          // Ficha GamaDass: una sola página estática; el id va en la URL del navegador.
          {
            source: "/gamadass/products/:id",
            destination: "/gamadass/products/__demo__/index.html",
          },
          {
            source: "/gamadass/products/:id/",
            destination: "/gamadass/products/__demo__/index.html",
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
