# Publicación · Portafolio y Hilo Asistencial

**Pendiente de autorización.** Este paquete sigue incluyendo código de la demo derivado del proyecto profesional. Obtén permiso para entregarlo a un proveedor de alojamiento y mostrar los flujos, y confirma que los CV se pueden distribuir. El ZIP está destinado a un repositorio privado. La aplicación publicada puede ser visible sin que el repositorio sea público.

## Vercel Hobby + Neon Free

El portafolio personal, las tres demos y los PDF comparten el origen https://gamaliel-troncoso-portfolio.vercel.app/. Vercel ejecuta Next.js con Node 22 en Cleveland. Las portadas, los CV, GamaDass y B2Exc se sirven como recursos estáticos. Hilo Asistencial usa funciones Node.js, Better Auth y la base ficticia existente en Neon Ohio.

1. Vincula con Vercel CLI el proyecto `gamaliel-troncoso-portfolio` de la cuenta Hobby. La configuración versionada ejecuta `npm ci --include=dev` y `npm run build:publicacion`.
2. Configura en Production `PORTFOLIO_BUNDLE=1`, `DEMO_PUBLIC_URL` con el origen HTTPS definitivo y `DATABASE_URL` con la conexión agrupada TLS a `hilo_asistencial_demo`. Guarda `BETTER_AUTH_SECRET` y `DEMO_ACCOUNT_PASSWORD` como secretos del proveedor. Usa el secreto de sesión propio del despliegue y la credencial de invitado que corresponde a la base sembrada.
3. Ejecuta `vercel deploy --prod` desde el commit revisado. Usa la conexión directa de Neon para migraciones o una siembra inicial sobre una base de demo vacía. En una migración de hosting sobre la base existente se conservan el esquema y los datos ficticios.

## Aceptación

En el equipo de verificación, con Node 22 y las dependencias instaladas:

```powershell
npm ci
npx playwright install chromium
npm run verify:publicacion -- --url "https://TU-ORIGEN-REAL"
```

Sustituye el marcador por el origen HTTPS real. El runner valida el certificado normalmente. Usa contextos nuevos, prueba ambos idiomas y CV, la entrada de invitado, hemograma, registros, PDF, bloqueo de escrituras y ancho a 360/390/768 px. Las sondas de escritura envían recursos inválidos para que un fallo del bloqueo no edite ni elimine un registro real. La prueba puede generar sesiones normales de invitado. El tiempo automatizado informa la espera observada durante la comprobación, sin prometer latencia al reclutador.

## Recuperación y versiones

Guarda por entrega el commit/tag, el lockfile, la versión de Node y el estado de las migraciones. Ante un fallo de aplicación, promueve en Vercel el último despliegue bueno y vuelve a ejecutar la aceptación. Un rollback del servicio no revierte PostgreSQL. Si el cambio de esquema no es compatible o se pierde la base ficticia, crea otra base vacía, aplica el seed desde el tag correspondiente, actualiza `DATABASE_URL` y despliega nuevamente. Nunca restaures un volcado clínico en este entorno.

Mantén en privado Hilo Asistencial y el paquete integrado. Si más adelante quieres un repositorio público, separa los materiales propios del portafolio y enlaza a la demo publicada. Excluye el código de terceros hasta contar con permiso explícito. Mantén secretos fuera de Git, conserva migraciones y lockfile, y evita subir logs, archivos temporales o volcados.

