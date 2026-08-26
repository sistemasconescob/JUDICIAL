# Plataforma de Gestión Judicial y Fideicomisos Inmobiliarios

Implementación del RFP "Plataforma Web de Gestión Documental, Seguimiento Judicial y Automatización Procesal". Monorepo en Node.js/TypeScript con 4 paquetes:

- `packages/shared` — tipos, esquemas Prisma/zod, parser de radicado, clasificador de etapas, cliente S3, colas BullMQ.
- `packages/api` — API REST (Fastify) con autenticación JWT por roles.
- `packages/worker` — ingesta de correo (IMAP), scraping judicial diario (Playwright), motor de alertas (Email/WhatsApp/Push), generación de impulsos procesales (PDF + borrador de correo), sincronización SIIGO.
- `packages/web` — frontend React (login, matriz digital, gestión documental, fideicomisos, dashboard, alertas, SIIGO).

## Arranque rápido (local con Docker)

```bash
cp .env.example .env
# Editar .env: como mínimo no requiere cambios para levantar el sistema con datos de prueba.

docker compose up -d postgres redis minio
npm install
npm run prisma:migrate
npm run prisma:seed

# En 3 terminales separadas (o via docker compose up api worker web):
npm run dev:api
npm run dev:worker
npm run dev:web
```

Frontend: http://localhost:5173 — Usuario admin inicial creado por el seed:

- Correo: `sistemas@conescob.international`
- Contraseña: `CambiarInmediatamente123!` (cámbiela después del primer login; hoy no hay endpoint de cambio de clave propio, actualícela directo en la tabla `User` o pídame que agregue el endpoint).

MinIO Console: http://localhost:9001 (usuario/clave: `minioadmin` / `minioadmin`).

## Qué funciona hoy sin configuración adicional

- Autenticación y roles (ADMIN / ABOGADO / ASISTENTE).
- Matriz Digital de procesos (reemplazo de Excel) con parsing automático de radicado (23 dígitos) → ciudad.
- Gestión documental: creación automática de carpetas por cliente/proceso en MinIO/S3, subida y descarga de documentos.
- Módulo de Fideicomisos Inmobiliarios.
- Motor de alertas y clasificador de etapa procesal (los envíos reales de Email/WhatsApp/Push requieren credenciales, ver abajo).
- Scraping del portal público "Consulta de Procesos Nacional Unificada" de la Rama Judicial.
- Generación de PDF de impulso procesal.
- Dashboard con KPIs.

## Qué requiere completar `.env` para operar en producción

| Función | Variables | Notas |
|---|---|---|
| Ingesta de correo / borradores de impulso | `IMAP_*` | Cuenta que recibe solicitudes (ej. `luzmirellaecheverri@gmail.com`). Usar App Password si es Gmail. |
| Alertas por email | `SENDGRID_API_KEY`, `ALERT_EMAIL_TO` | |
| Alertas por WhatsApp | `TWILIO_*`, `ALERT_WHATSAPP_TO` | Requiere número de WhatsApp Business aprobado en Twilio. |
| Alertas push | `VAPID_*` | El usuario debe activar notificaciones en el navegador (endpoint `/api/push/subscribe`). |
| Conciliación contable | `SIIGO_*` | Usuario y "Access Key" del API de SIIGO. |
| Scraping Siglo XXI / portales regionales / Superintendencias | `SIGLO_XXI_*`, `SUPERSOCIEDADES_*`, `SIC_*` | Adaptadores en `packages/worker/src/scraping/adapters/stubs.ts` quedan como esqueleto documentado: requieren validar selectors en vivo antes de activarse (ver comentarios en ese archivo). |

## Verificación end-to-end sugerida

1. `docker compose up -d postgres redis minio` y confirmar los 3 contenedores healthy.
2. `npm run prisma:migrate && npm run prisma:seed`.
3. Iniciar `api`, `worker`, `web` y hacer login en http://localhost:5173.
4. Crear un cliente y un proceso con un radicado de 23 dígitos real → confirmar en MinIO Console que se crearon las carpetas `clientes/<id>/procesos/<id>/{memoriales,tutelas,autos,pruebas,notificaciones,impulsos}`.
5. Desde el detalle del proceso, click en "Actualizar actuaciones" → revisar logs del worker para ver el resultado del scraping (el adaptador de la Consulta Unificada corre en vivo contra el portal público).
6. Agregar manualmente una anotación con la palabra "INADMISIÓN" → confirmar que aparece una `Alert` en la pestaña de Alertas (el envío real solo se marca `ENVIADO` si SendGrid/Twilio están configurados; si no, queda `FALLIDO` con el motivo).
7. Click en "Generar impulso procesal" → confirmar en MinIO que se subió el PDF y en la tabla de Impulsos que quedó el registro (el borrador de correo solo se crea si IMAP está configurado).
8. Revisar el Tablero General para ver los KPIs actualizados.
