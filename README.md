# Plataforma de Gestión Judicial y Fideicomisos Inmobiliarios

Plataforma web para el Área Legal & Fideicomisos: centraliza la gestión documental, la matriz digital de procesos, el seguimiento judicial automatizado (scraping + alertas), la generación de impulsos procesales, la conciliación contable con SIIGO y el control de tiempo de uso por usuario.

Construida como implementación del RFP "Plataforma Web de Gestión Documental, Seguimiento Judicial y Automatización Procesal", más funciones adicionales inspiradas en [ICARUS](https://www.icarus.com.co/) (búsqueda avanzada, carga/exportación masiva por Excel, evidencia de scraping, jerarquías de usuario, reintentos automáticos, resumen diario).

## Arquitectura

Monorepo Node.js/TypeScript con npm workspaces:

```
packages/
  shared/   Tipos, esquemas Zod/Prisma, parser de radicado, clasificador de etapas,
            cliente S3, colas BullMQ. Usado por api y worker.
  api/      API REST (Fastify) con autenticación JWT por roles.
  worker/   Ingesta de correo (IMAP), scraping judicial (Playwright + OCR),
            motor de alertas (Email/WhatsApp/Push), impulsos procesales,
            sincronización SIIGO, resumen diario. Todo corre en colas BullMQ (Redis).
  web/      Frontend React + Vite (todas las pantallas).
prisma/     Esquema de base de datos y migraciones (PostgreSQL).
infra/      Dockerfiles de cada paquete.
docker-compose.yml   Postgres, Redis, MinIO y los 3 servicios de la app.
```

## Requisitos previos

- **Node.js 20+** y npm (viene con Node).
- **Docker Desktop** (para Postgres, Redis y MinIO en local). En Windows, asegúrate de que esté iniciado antes de levantar el proyecto.
- **Git**.

No se necesita instalar Postgres/Redis/MinIO manualmente: `docker compose` los levanta todos.

## Instalación y arranque (desarrollo local)

```bash
# 1. Clonar e instalar dependencias de todo el monorepo
git clone <url-del-repo>
cd Judicial
npm install

# 2. Variables de entorno
cp .env.example .env
# El sistema arranca y es usable con datos de prueba sin editar nada más.
# Ver la sección "Variables de entorno" para las integraciones reales (correo, SIIGO, etc.)

# 3. Levantar infraestructura (Postgres, Redis, MinIO)
docker compose up -d postgres redis minio

# 4. Generar el cliente de Prisma, migrar la base de datos y cargar datos de ejemplo
npm run prisma:migrate
npm run prisma:seed

# 5. Levantar los 3 servicios (en 3 terminales separadas)
npm run dev:api      # API en http://localhost:4000
npm run dev:worker   # Colas: scraping, alertas, impulsos, SIIGO, resumen diario
npm run dev:web      # Frontend en http://localhost:5173
```

Abre **http://localhost:5173** e inicia sesión con el usuario creado por el seed:

- **Correo:** `sistemas@conescob.international`
- **Contraseña:** `CambiarInmediatamente123!`

Cámbiala después del primer login (hoy se actualiza directo en la tabla `User` de la base de datos, o pide agregar un endpoint de cambio de clave si se necesita desde la interfaz).

**MinIO Console** (para ver los documentos/carpetas generados): http://localhost:9001 (usuario/clave: `minioadmin` / `minioadmin`).

### Puerto de Postgres

El `docker-compose.yml` expone Postgres en el puerto **5434** del host (no el 5432 estándar), para no chocar con otra instancia de Postgres que ya esté corriendo en la máquina. Si necesitas conectarte con un cliente externo (DBeaver, psql, etc.), usa `localhost:5434`.

## Scripts disponibles

| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias de todos los paquetes del monorepo |
| `npm run dev:api` / `dev:worker` / `dev:web` | Arranca cada servicio en modo desarrollo (recarga automática) |
| `npm run build` | Compila todos los paquetes (TypeScript) |
| `npm run prisma:migrate` | Crea/aplica migraciones de base de datos a partir de `prisma/schema.prisma` |
| `npm run prisma:generate` | Regenera el cliente de Prisma sin crear una migración nueva |
| `npm run prisma:seed` | Crea el usuario administrador y despachos de ejemplo |
| `npm run prisma:studio` | Abre una interfaz visual para explorar/editar la base de datos |
| `docker compose up -d postgres redis minio` | Levanta solo la infraestructura (para desarrollo local con `npm run dev:*`) |
| `docker compose up -d` | Levanta todo, incluyendo `api`/`worker`/`web` en contenedores (build vía `infra/docker/*`) |
| `docker compose down` | Apaga todo (los datos persisten en volúmenes hasta que se borren explícitamente) |

## Módulos y funcionalidades implementadas

**Gestión documental y matriz digital**
- Login con roles (Administrador / Abogado / Asistente).
- Ingesta de correo por IMAP: crea el cliente automáticamente y, si el correo trae el radicado (23 dígitos) en el asunto o el cuerpo, abre el proceso solo.
- Matriz Digital de procesos con parsing automático de radicado → ciudad, buscador (radicado/cédula/nombre/ciudad/despacho), filtro "solo mis procesos", asignación de responsable.
- Extracción automática de datos desde un PDF adjunto (radicado, cuantía, despacho) al crear un proceso o un estudio de fideicomiso — con **OCR automático** si el PDF es un escaneo sin texto.
- Carga masiva de procesos por Excel (con historial de exitosos/fallidos/no encontrados) y exportación a Excel con un clic.
- Carpetas automáticas por cliente/proceso en S3/MinIO; subida y descarga de documentos.
- Estudios Preliminares de Fideicomisos Inmobiliarios.

**Seguimiento judicial automatizado**
- Scraping diario (Playwright) contra el portal público "Consulta de Procesos Nacional Unificada", con reintentos automáticos (3 intentos, backoff exponencial) si falla.
- Captura de pantallazo del portal en cada consulta, como evidencia/respaldo legal, descargable desde el expediente.
- Clasificador automático de etapa procesal por palabras clave.
- Motor de alertas multicanal (Email/SendGrid, WhatsApp/Twilio, Push nativo del navegador) por INADMISIÓN, EJECUTORIA, TRASLADO e inactividad.
- Resumen diario (estilo "7 a.m.") con todo lo nuevo de las últimas 24 horas, enviado por correo y visible en la app.
- Generación automática de memorial de impulso procesal (PDF) y borrador de correo al despacho.

**Contabilidad y administración**
- Integración con SIIGO: la cuenta se conecta/desconecta desde la propia app (pantalla SIIGO, solo Administrador), sin tocar el servidor.
- Gestión de usuarios y jerarquías (solo Administrador).
- **Control de Tiempo de Uso** (solo Administrador): cuánto tiempo pasa cada usuario logueado gestionando cada proceso o navegando cada sección, contabilizado automáticamente mientras la pestaña está activa (se pausa sola al cambiar de ventana o cerrarla), con reporte exportable a Excel y PDF.
- Tablero General con KPIs en tiempo real.

## Variables de entorno

Copia `.env.example` a `.env`. La aplicación arranca y es completamente usable con datos de prueba sin llenar nada más; las integraciones externas simplemente no se activan hasta configurarlas.

| Función | Variables | Notas |
|---|---|---|
| Ingesta de correo / borradores de impulso | `IMAP_HOST`, `IMAP_USER`, `IMAP_PASSWORD`, `IMAP_MAILBOX` | Cuenta que recibe solicitudes (ej. `luzmirellaecheverri@gmail.com`). Con Gmail, usar una "Contraseña de aplicación", no la clave normal. |
| Alertas por email | `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`, `ALERT_EMAIL_TO` | Cuenta gratuita de SendGrid alcanza para empezar. |
| Alertas por WhatsApp | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `ALERT_WHATSAPP_TO` | Requiere número de WhatsApp Business (o el sandbox de pruebas de Twilio). |
| Alertas push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VITE_VAPID_PUBLIC_KEY` | No requiere cuenta externa: generar el par con `node -e "console.log(require('web-push').generateVAPIDKeys())"`. Las dos primeras van al backend, la tercera (idéntica a la pública) al frontend. Cada usuario activa las notificaciones desde el botón en la barra superior. |
| Conciliación SIIGO | *(ninguna variable obligatoria)* | Se conecta desde la propia app: pantalla **SIIGO → Conectar cuenta SIIGO** (solo Administrador). `SIIGO_USERNAME`/`SIIGO_ACCESS_KEY`/`SIIGO_PARTNER_ID` en `.env` quedan como alternativa de respaldo si se prefiere configurar por archivo en vez de por la interfaz. |
| Scraping — portal público | `CONSULTA_UNIFICADA_URL`, `SCRAPING_DAILY_CRON` | Ya vienen con valores por defecto funcionales; no requiere credenciales (portal público). |
| Scraping — Siglo XXI / Superintendencias | `SIGLO_XXI_*`, `SUPERSOCIEDADES_*`, `SIC_*` | Adaptadores en `packages/worker/src/scraping/adapters/stubs.ts` quedan como esqueleto documentado: requieren validar selectors en vivo antes de activarse. |
| Resumen diario | `RESUMEN_DIARIO_CRON` | Por defecto `0 7 * * *` (7 a.m.). Se puede disparar manualmente desde Alertas → "Generar ahora". |
| Base de datos / Redis / S3 | `DATABASE_URL`, `REDIS_URL`, `S3_*` | Ya apuntan a los contenedores de `docker-compose.yml`; no requieren cambios en desarrollo local. |

## Solución de problemas comunes

- **"No se pudo regenerar el cliente de Prisma" / error EPERM en Windows**: ocurre porque `api` o `worker` tienen el motor de Prisma cargado en memoria. Detén los procesos de Node antes de correr `npm run prisma:migrate` (en Windows: `Get-Process node | Stop-Process -Force` desde PowerShell), luego vuelve a arrancarlos.
- **Puerto 5432/6379/9000 ocupado al levantar Docker**: normalmente indica que ya tienes otro Postgres/Redis/MinIO corriendo en la máquina (de otro proyecto). El `docker-compose.yml` de este proyecto ya usa `5434` para Postgres para evitar el choque más común; si persiste con Redis o MinIO, cambia el puerto expuesto en `docker-compose.yml`.
- **Docker Desktop no está corriendo**: en Windows, ábrelo manualmente (o `start "" "/c/Program Files/Docker/Docker/Docker Desktop.exe"` desde Git Bash) y espera a que el ícono indique que el motor está listo antes de correr `docker compose up`.
- **Rutas `/tmp/...` en Git Bash vs. Node en Windows**: si escribes scripts de prueba, ten en cuenta que Node.js interpreta `/tmp/archivo` como `C:\tmp\archivo`, mientras que herramientas de Git Bash (como `curl`) esperan `/c/tmp/archivo` para el mismo archivo físico.
- **`curl -F "file=@ruta;type=..."` falla en Windows**: la build de `curl` de Git Bash en Windows tiene problemas con el sufijo `;type=` en formularios multipart. Omitir ese sufijo (`curl -F "file=@ruta"` a secas) funciona correctamente.

## Verificación end-to-end sugerida

1. `docker compose up -d postgres redis minio` y confirmar los 3 contenedores healthy (`docker ps`).
2. `npm run prisma:migrate && npm run prisma:seed`.
3. Iniciar `api`, `worker`, `web` y hacer login en http://localhost:5173.
4. Crear un cliente y un proceso con un radicado de 23 dígitos → confirmar en MinIO Console que se crearon las carpetas `clientes/<id>/procesos/<id>/{memoriales,tutelas,autos,pruebas,notificaciones,impulsos}`.
5. Desde el detalle del proceso, clic en "Actualizar actuaciones" → revisar la sección "Evidencia del scraping" (pantallazo real del portal) y los logs del worker.
6. Agregar manualmente una anotación con la palabra "INADMISIÓN" → confirmar que aparece una alerta en la pestaña Alertas (queda `FALLIDO` con el motivo si SendGrid/Twilio no están configurados, `ENVIADO` si sí).
7. Clic en "Generar impulso procesal" → confirmar el PDF en la sección de Impulsos, descargable con un clic.
8. Como Administrador, entrar a Usuarios (crear un abogado), Tiempo de Uso (esperar ~20s en cualquier pantalla y ver el registro aparecer) y SIIGO (conectar una cuenta de prueba).
9. Revisar el Tablero General para ver los KPIs actualizados.

## Roles

| Rol | Puede |
|---|---|
| **Administrador** | Todo lo anterior, más: gestionar usuarios, ver/exportar el Tiempo de Uso, conectar/desconectar SIIGO, sincronizar SIIGO manualmente |
| **Abogado** | Gestionar clientes, procesos, fideicomisos, documentos, impulsos; ver alertas y el resumen diario |
| **Asistente** | Mismo acceso operativo que Abogado (pensado para tareas de apoyo/carga de información) |
