# Placard

App móvil de guardarropa inteligente. «Ya tenés con qué».

Estamos en el **MVP 1 (placard digital sin IA)**. Por ahora está la base del proyecto y una pantalla provisoria que confirma que el celular llega a Supabase.

## Estructura

```text
apps/mobile        app: Expo SDK 58 + Expo Router, TypeScript estricto
  src/app/         pantallas (cada archivo es una ruta)
  src/lib/         código de apoyo
packages/shared    código compartido (hoy, la paleta de marca)
supabase/
  config.jsonc     configuración del Supabase local
  migrations/      migraciones SQL
  tests/           pruebas de las tablas y sus permisos
  functions/       Edge Functions
```

`apps/admin` (el panel interno) se crea en el MVP 5.

## Qué necesitás

- **Node** 22.13 o más nuevo dentro de la versión 22 (también sirve 24.3+ o 26+). Con nvm: `nvm install`.
- **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** abierto, para correr Supabase en tu computadora.
- **Expo Go** en el celular, desde App Store o Google Play.
- El celular y la computadora en la **misma red Wi-Fi**.

Todo es gratis. La CLI de Supabase se instala sola con `npm install`.

## Correrla en tu celular

Todos los comandos van desde la raíz del repositorio.

1. Instalá las dependencias:

   ```bash
   npm install
   ```

2. Con Docker abierto, levantá Supabase. La primera vez tarda porque descarga las imágenes:

   ```bash
   npm run db:start
   ```

3. Creá tu archivo de variables:

   ```bash
   cp apps/mobile/.env.example apps/mobile/.env
   ```

   Completá `apps/mobile/.env` con:
   - `EXPO_PUBLIC_SUPABASE_URL`: `http://TU_IP:54321`. En Mac, la IP sale con `ipconfig getifaddr en0`. No uses `localhost`, porque en el celular apunta al propio celular.
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: la clave que empieza con `sb_publishable_`. La ves con `npm run db:status`.

4. Arrancá la app:

   ```bash
   npm run mobile
   ```

5. Escaneá el QR: en iPhone con la cámara, en Android desde Expo Go.

**Está bien si** ves «Placard» sobre fondo rosado y el mensaje «Supabase conectado».

## Comandos

| Comando             | Qué hace                                               |
| ------------------- | ------------------------------------------------------ |
| `npm run mobile`    | Arranca la app                                         |
| `npm run check`     | Revisa formato, ESLint y tipos. Correlo antes de subir |
| `npm run format`    | Corrige el formato con Prettier                        |
| `npm run db:start`  | Levanta Supabase local                                 |
| `npm run db:status` | Muestra las URLs y claves locales                      |
| `npm run db:reset`  | Borra la base local y vuelve a aplicar las migraciones |
| `npm run db:test`   | Prueba las tablas y sus permisos en la base local      |
| `npm run db:stop`   | Apaga Supabase local (conserva los datos)              |

Con Supabase corriendo, el panel para ver la base está en <http://127.0.0.1:54323> y los mails de prueba en <http://127.0.0.1:54324>.

Para sumar una librería a la app, usá `npx expo install NOMBRE` dentro de `apps/mobile`: elige la versión compatible con el SDK.

## Variables y secretos

- Todo lo que empieza con `EXPO_PUBLIC_` queda dentro de la app y cualquiera puede leerlo. Ahí solo van la URL y la clave publicable.
- Los secretos (Gemini, Mercado Pago, clave secreta de Supabase) van solo en las Edge Functions, en `supabase/functions/.env`.
- Los archivos `.env` no se suben a git. Los `.env.example` sí, sin claves reales.

## Si algo falla

- **«Te falta completar apps/mobile/.env»:** creá el archivo, completá las dos variables y reiniciá con `npm run mobile -- --clear`.
- **«No llego a Supabase»:** fijate si cambió tu IP, si Docker está abierto y si `npm run db:status` responde. Desde el navegador del celular, `http://TU_IP:54321/auth/v1/health` tiene que contestar algo, aunque sea un error de clave.
- **El QR no carga:** revisá que ambos estén en la misma Wi-Fi y que el firewall de la Mac permita conexiones entrantes a Node. En redes que aíslan los dispositivos (como las de la facu), compartí internet desde el celular y volvé a poner la IP nueva.
- **Expo Go dice que el proyecto es incompatible:** la versión de las tiendas soporta un solo SDK de Expo. Cuando pase al 59 hay que actualizar el proyecto: `npx expo install expo@^59.0.0 --fix` dentro de `apps/mobile`.
