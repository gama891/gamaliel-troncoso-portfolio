# Publicación · Portafolio y Hilo Asistencial

**Pendiente de autorización.** Este paquete sigue incluyendo código de la demo derivado del proyecto profesional. Obtén permiso para entregarlo a un proveedor de alojamiento y mostrar los flujos, y confirma que los CV se pueden distribuir. El ZIP está destinado a un repositorio privado. La aplicación publicada puede ser visible sin que el repositorio sea público.

## Render Starter + Neon Free

Usa un único Web Service de Render con el paquete en la raíz de un repositorio privado autorizado. El servidor Next.js entrega el portafolio español e inglés, la sesión de invitado, la demo de solo lectura y el PDF en el mismo origen. El subdominio HTTPS que asigna Render sirve para empezar sin comprar un dominio.

1. Crea en Neon un proyecto dedicado y una base **vacía** llamada `hilo_asistencial_demo`. Elige una región cercana a la del servicio y copia la conexión directa con TLS para migrar y sembrar. Conserva el parámetro TLS del proveedor. Evita copiar la base local.
2. Vincula el repositorio a un Web Service Node Starter de Render. Desactiva el despliegue automático inicialmente. Identifica el origen HTTPS definitivo (subdominio de Render o dominio propio). Si se intentó una primera compilación antes de configurarlo, vuelve a desplegar con ese origen.
3. Configura `DATABASE_URL`, `DEMO_PUBLIC_URL`, `BETTER_AUTH_SECRET` y `DEMO_ACCOUNT_PASSWORD` como variables privadas del servicio. Usa Node 22. Define los mismos valores en un `.env` local ignorado por Git para preparar la base. Genera secretos distintos y aleatorios: ejecuta dos veces `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Conserva la contraseña de demo idéntica entre la siembra y el servicio.
4. Desde una copia autorizada del paquete, ejecuta `npm ci` y `npm run db:publicacion` una vez, apuntando a la base vacía. El comando aplica migraciones y carga los casos ficticios. Para cambios de esquema posteriores usa `npm run drizzle:migrate` después de probar en otra base. Si la siembra inicial falla a medias, corrige la causa y aprovisiona otra base vacía; no borres la anterior para reintentar.
5. En Render configura Build Command `npm ci --include=dev && npm run build:publicacion`, Start Command `npm run start:publicacion -- --hostname 0.0.0.0` y Health Check Path `/`. Next.js usa el `PORT` que inyecta Render. Ese chequeo mantiene el control del servidor web sin consultar Neon cada pocos segundos. Usa `/api/health` al desplegar o diagnosticar la conexión, sin sondeos permanentes.
6. Despliega el commit revisado. La compilación usa `DEMO_PUBLIC_URL` para las URL canónicas y la vista previa social. Comparte únicamente el origen que configuraste y comprueba la URL desde una sesión externa antes de añadirla al CV.

## Aceptación

En el equipo de verificación, con Node 22 y las dependencias instaladas:

```powershell
npm ci
npx playwright install chromium
npm run verify:publicacion -- --url "https://TU-ORIGEN-REAL"
```

Sustituye el marcador por el origen HTTPS real. El runner valida el certificado normalmente. Usa contextos nuevos, prueba ambos idiomas y CV, la entrada de invitado, hemograma, registros, PDF, bloqueo de escrituras y ancho a 360/390/768 px. Las sondas de escritura envían recursos inválidos para que un fallo del bloqueo no edite ni elimine un registro real. La prueba puede generar sesiones normales de invitado. El tiempo automatizado informa la espera observada durante la comprobación, sin prometer latencia al reclutador.

## Recuperación y versiones

Guarda por entrega el commit/tag, el lockfile, la versión de Node y el estado de las migraciones. Ante un fallo de aplicación, recupera en Render el último despliegue bueno y vuelve a ejecutar la aceptación. Un rollback del servicio no revierte PostgreSQL. Si el cambio de esquema no es compatible o se pierde la base ficticia, crea otra base vacía, aplica el seed desde el tag correspondiente, actualiza `DATABASE_URL` y despliega nuevamente. Nunca restaures un volcado clínico en este entorno.

Mantén en privado Hilo Asistencial y el paquete integrado. Si más adelante quieres un repositorio público, separa los materiales propios del portafolio y enlaza a la demo publicada. Excluye el código de terceros hasta contar con permiso explícito. Mantén secretos fuera de Git, conserva migraciones y lockfile, y evita subir logs, archivos temporales o volcados.

