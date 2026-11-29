# Fundación Anican - ERP y Sistema de Gestión

Sistema de planificación de recursos y gestión administrativa interna para la Fundación Anican. Permite administrar expedientes médicos de pacientes pediátricos oncológicos y controlar el inventario de ayudas institucionales.

## Stack Tecnológico
- **Frontend:** React 19, TypeScript, Vite
- **UI:** Mantine v9
- **Backend:** Supabase (PostgreSQL + GoTrue Auth)

## Configuración del Entorno (Local / Nube)

1. **Instalar dependencias** (uso estricto de pnpm):
   ```bash
   pnpm install
   ```

2. **Variables de Entorno:**
   Copia el archivo `.env.example` a un nuevo archivo llamado `.env.local` y configura tus llaves:
   ```env
   VITE_SUPABASE_URL=tu_url_de_supabase_cloud
   VITE_SUPABASE_ANON_KEY=tu_anon_key
   SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key_secreto

   # Credenciales para el administrador por defecto
   ADMIN_EMAIL=admin@anican.org
   ADMIN_PASSWORD=usa_una_clave_larga_y_unica
   ```
   > **Nota:** La llave `SUPABASE_SERVICE_ROLE_KEY` es estrictamente necesaria para el script de inicialización de usuarios. Nunca la expongas en el código frontend.

## Inicializar el Proyecto (Seed del Administrador)

Para poder iniciar sesión por primera vez y probar la aplicación, necesitas tener un usuario **Administrador** registrado. Hemos preparado un script oficial en NodeJS que utiliza la API de Supabase para insertarlo de forma segura (compatible con entornos locales y proyectos en la nube).

Ejecuta el siguiente comando en tu terminal (requiere Node 20+ para leer el `--env-file`):

```bash
node --env-file=.env.local scripts/seed-admin.js
```

Este comando se encargará de:
1. Crear el usuario nativamente en el módulo de Autenticación (GoTrue).
2. Crear y vincular su perfil público asignándole el rol `Administrador` en la tabla `perfiles`.

## Iniciar el Servidor de Desarrollo

Una vez configuradas las variables y creado el administrador:

```bash
pnpm run dev
```

Abre tu navegador, entra a la dirección local e inicia sesión con las credenciales por defecto (`admin@anican.org` / `admin12345`).

## Continuidad de Supabase en el plan Free

El workflow `.github/workflows/supabase-keep-alive.yml` consulta diariamente la función `anican_keep_alive()` mediante GitHub Actions. La función no modifica datos de negocio; solo confirma que la API y la base de datos responden.

Configura estos secretos en el repositorio de GitHub:

- `SUPABASE_URL`: URL pública del proyecto.
- `SUPABASE_ANON_KEY`: clave pública anon del proyecto.

El workflow puede ejecutarse manualmente desde la pestaña **Actions** para comprobar la configuración. Esta mitigación depende de GitHub Actions y no sustituye un plan de Supabase sin pausa automática.

## Donaciones públicas

La landing debe enviar las donaciones a la Edge Function `registrar-donacion-publica`; la tabla `donaciones_pendientes` no acepta inserciones anónimas directas.

Configura el secreto de rate limiting y despliega la función:

```bash
pnpm exec supabase secrets set PUBLIC_DONATION_RATE_LIMIT_SALT="una-cadena-secreta-larga"
pnpm exec supabase functions deploy registrar-donacion-publica
```

El `SUPABASE_SERVICE_ROLE_KEY` es inyectado por Supabase en la Edge Function y nunca debe configurarse en Vercel, el navegador ni GitHub Actions.

### IP real del donante a través del proxy de la landing

La landing llama a `registrar-donacion-publica` desde su endpoint serverless de Vercel, así que la IP de conexión es la de salida de Vercel y todos los donantes compartirían el mismo cupo del rate limit (5 donaciones por hora por origen). Para evitarlo, el proxy reenvía la IP real del donante y se autentica con un secreto compartido:

| Cabecera | Contenido |
| --- | --- |
| `x-anican-client-ip` | IP real del donante (IPv4 o IPv6). |
| `x-anican-proxy-secret` | Valor de `DONATION_PROXY_SECRET`. |

La Edge Function solo usa `x-anican-client-ip` si `DONATION_PROXY_SECRET` está configurado (mínimo 32 caracteres), el secreto recibido coincide (comparación en tiempo constante) y la IP tiene un formato válido. En cualquier otro caso ignora la cabecera y usa la IP de conexión, por lo que un cliente externo no puede falsificarla para evadir el límite. Los rechazos se registran solo con el motivo (`weak_secret`, `invalid_secret`, `invalid_client_ip`), nunca con el secreto.

Despliegue (debe hacerse junto con el cambio de la landing que envía las cabeceras):

```bash
# 1. Generar un secreto aleatorio (guárdalo en un gestor de contraseñas)
openssl rand -hex 32

# 2. Configurarlo en Supabase y desplegar la función
pnpm exec supabase secrets set DONATION_PROXY_SECRET="<secreto-generado>"
pnpm exec supabase functions deploy registrar-donacion-publica
```

3. Configura el mismo valor como variable privada `DONATION_PROXY_SECRET` en Vercel (proyecto `anican-landing`, sin prefijo `PUBLIC_`) y redepliega la landing.

Para rotar el secreto, actualízalo primero en Supabase y luego en Vercel; durante el intervalo las donaciones siguen funcionando, pero con el cupo compartido de la IP de Vercel.

Pruebas de la resolución de IP (`client-ip.ts`), ejecutables con Deno o con Node 22.6+:

```bash
deno test supabase/functions/registrar-donacion-publica/
node --test supabase/functions/registrar-donacion-publica/client-ip.test.ts
```

## Pruebas RLS con JWT

La prueba remota usa únicamente la clave `anon` y credenciales temporales de un Voluntario y un Administrador. El script carga automáticamente `.env.local` y acepta `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` desde ese archivo.

```bash
export VOLUNTEER_EMAIL="voluntario@ejemplo.org"
export VOLUNTEER_PASSWORD="clave-del-voluntario"
pnpm run test:rls
```

Si no usas `.env.local`, define también `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. En PowerShell, usa `$env:NOMBRE="valor"` antes de ejecutar `pnpm run test:rls`. La prueba valida inserción anónima, escalamiento de rol, aprobación de donaciones por Voluntario y lectura administrativa.
