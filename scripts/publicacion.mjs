import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import "dotenv/config";
import pg from "pg";

const [, , command, ...args] = process.argv;
process.env.PORTFOLIO_BUNDLE = "1";
process.env.NEXT_TELEMETRY_DISABLED = "1";

function run(script, parameters = []) {
  const result = spawnSync(process.execPath, [script, ...parameters], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function validateEnvironment() {
  const address = new URL(process.env.DEMO_PUBLIC_URL ?? "");
  const local = ["127.0.0.1", "localhost"].includes(address.hostname);
  if (!(address.protocol === "https:" || (local && address.protocol === "http:")) ||
    address.pathname !== "/" || address.search || address.hash || address.username || address.password) {
    throw new Error("DEMO_PUBLIC_URL debe ser el origen HTTPS del portafolio. Se permite HTTP en localhost.");
  }
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (database.pathname !== "/hilo_asistencial_demo") {
    throw new Error("Configura una base exclusiva de datos ficticios llamada hilo_asistencial_demo.");
  }
  if ((process.env.BETTER_AUTH_SECRET?.length ?? 0) < 32 ||
    (process.env.DEMO_ACCOUNT_PASSWORD?.length ?? 0) < 16) {
    throw new Error("Define BETTER_AUTH_SECRET y DEMO_ACCOUNT_PASSWORD con valores aleatorios de al menos 32 y 16 caracteres, respectivamente.");
  }
}

async function cleanDemoContacts(client) {
  await client.query(`
    update patient set rut = null, identifier = null, pasaporte = null,
      email = 'paciente-' || id || '@ejemplo.test',
      phone_mobile = '+5600000' || lpad(id::text, 4, '0'),
      phone_fixed = null, emergency_contact_phone = '+5600000' || lpad((id + 100)::text, 4, '0');
    update app_user set email = 'profesional-' || id || '@ejemplo.test', professional_id = null;
  `);
}

async function prepareShareMetadata() {
  const address = process.env.DEMO_PUBLIC_URL ? new URL(process.env.DEMO_PUBLIC_URL) : null;
  const origin = address?.protocol === "https:" ? address.origin : "";
  const pages = [
    ["public/portfolio.html", "/", "es"],
    ["public/en/index.html", "/en/", "en"],
  ];
  for (const [file, path, language] of pages) {
    const html = await readFile(file, "utf8");
    const url = origin + path;
    const metadata = origin ? [
      `<link rel="canonical" href="${url}">`,
      `<link rel="alternate" hreflang="${language}" href="${url}">`,
      `<link rel="alternate" hreflang="x-default" href="${origin}/">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:image" content="${origin}/hilo-asistencial-preview.png">`,
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta property="og:image:alt" content="Gamaliel Troncoso · Hilo Asistencial">',
    ] : [];
    const marker = /<!-- PUBLICACION:INICIO -->[\s\S]*?<!-- PUBLICACION:FIN -->/;
    if (!marker.test(html)) throw new Error(`Faltan los marcadores de publicación en ${file}`);
    await writeFile(file, html.replace(marker, [
      "<!-- PUBLICACION:INICIO -->",
      ...metadata,
      "<!-- PUBLICACION:FIN -->",
    ].join("\n  ")));
  }
}

if (command === "build") {
  await prepareShareMetadata();
  run("node_modules/next/dist/bin/next", ["build", "--webpack", ...args]);
} else if (command === "start") {
  validateEnvironment();
  run("node_modules/next/dist/bin/next", ["start", ...args]);
} else if (command === "seed") {
  validateEnvironment();
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
  const { rows: [schema] } = await client.query("select to_regclass('public.service') as existing");
  if (schema.existing) throw new Error("La base de publicación debe estar vacía antes de cargar los datos ficticios.");
  run("node_modules/drizzle-kit/bin.cjs", ["migrate"]);
  for (const name of ["init-base-data", "seed-complete-demo", "seed-teams", "seed-portfolio-examples"]) {
    process.env.SEED_PORTFOLIO_FIXTURES = "1";
    run("node_modules/tsx/dist/cli.mjs", [`src/scripts/${name}.ts`]);
  }
  await cleanDemoContacts(client);
  await client.query(`do $$
    declare demo_team_id bigint;
    declare inserted_members integer;
    begin
      insert into team (name, description)
      values ('Equipo Prueba', 'Equipo ficticio para las atenciones de demostración de Hilo Asistencial.')
      returning id into demo_team_id;
      insert into team_member (team_id, user_id, role, order_idx)
        select demo_team_id, app_user.id, fixture.role, fixture.order_idx
        from (values ('jperez', 'Coordinador', 0), ('enfermera1', 'Enfermería', 1)) fixture (username, role, order_idx)
        join app_user on app_user.username = fixture.username;
      get diagnostics inserted_members = row_count;
      if inserted_members <> 2 then
        raise exception 'Faltan integrantes de Equipo Prueba';
      end if;
      update service set team_id = demo_team_id;
    end $$;`);
  } finally {
    await client.end();
  }
} else {
  throw new Error("Usa build, start o seed.");
}
