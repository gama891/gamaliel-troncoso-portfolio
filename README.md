# Gamaliel Troncoso · Full-stack portfolio

Bilingual portfolio and technical demos for clinical workflows and e-commerce. The B2Exc case study describes a professional role-confirmation module and its validation with clients.

[Live site](https://gamaliel-troncoso-portfolio.vercel.app/) · [English](https://gamaliel-troncoso-portfolio.vercel.app/en/)

| Project | What it demonstrates |
| --- | --- |
| [Hilo Asistencial](https://gamaliel-troncoso-portfolio.vercel.app/pabellon/?caso=consulta&idioma=en) | Guest access to a fictional consultation. A service hierarchy links the consultation, its tests and records. The app generates a consolidated PDF and blocks public writes. |
| [GamaDass](https://gamaliel-troncoso-portfolio.vercel.app/gamadass/index.html?lang=en) | Static demo with local images, catalog filters, product pages, cart and simulated checkout. |
| [B2Exc case study](https://gamaliel-troncoso-portfolio.vercel.app/en/#titulo-b2exc) | Weighted yes/no evaluations for operational meetings, dashboards with combined filters and direct client validation. |

## Architecture

- The Spanish and English portfolio pages, CVs and GamaDass export are static resources in `public/`.
- Hilo Asistencial uses Next.js route handlers on Node 22, Better Auth guest sessions, Drizzle and Neon PostgreSQL. Report rendering runs on the server. Production uses an isolated, fictional demo dataset.
- The public deployment runs on Vercel Hobby. Next.js rewrites preserve the demo routes and let Vercel serve the static assets directly.

## Run locally

1. Install Node 22 and run `npm ci`.
2. Copy `.env.example` to `.env` and configure an empty local PostgreSQL database named `hilo_asistencial_demo`. Set `DEMO_PUBLIC_URL=http://localhost:3000` and use random values of at least 32 characters for `BETTER_AUTH_SECRET` and 16 characters for `DEMO_ACCOUNT_PASSWORD`.
3. Run `npm run db:publicacion` once on that empty database, then `npm run build:publicacion` and `npm run start:publicacion`. Open the [local portfolio](http://localhost:3000/).

Keep environment files, database credentials and dumps out of Git. The deployed app uses a pooled TLS Neon connection. Use a direct connection for schema migrations on the dedicated demo database and keep production secrets in the hosting environment.

## Verification

Run `npm run typecheck` for TypeScript checks. On the public site, verify both languages and CV downloads, then follow Hilo from consultation to the hemogram and PDF. An unauthenticated write with an invalid payload must return HTTP 403. In GamaDass, check the local images, filters, product page, cart and simulated checkout. The public walkthroughs were checked in Chromium at 390 and 1366 px.

Publication of these demos does not grant rights over material from the original professional projects.

