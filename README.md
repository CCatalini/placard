# Placard

App web instalable de guardarropa inteligente. «Ya tenés con qué».

Estamos en el **MVP 4 (beta cerrada)**, que sale por la web. Ya se puede crear una cuenta, cargar varias prendas juntas a partir de sus fotos, buscarlas y filtrarlas, ver las olvidadas, marcar «Lo uso hoy» en la ficha de cada una y ver en Resumen cuánto usás tu ropa. La pestaña Outfits arma conjuntos con tus prendas según lo que pidas, la ocasión y el clima, con IA, o te deja combinarlas a vos. Quien entra por primera vez ve una bienvenida, y desde Resumen, en «Tu cuenta», puede leer la política de privacidad y borrar su cuenta.

## Estructura

```text
apps/mobile        app: Expo SDK 58 + Expo Router, TypeScript estricto
  src/app/         pantallas (cada archivo es una ruta)
    (auth)/        entrar, crear cuenta y cambiar la contraseña
    (tabs)/        las cuatro pestañas; solo con la sesión iniciada
  src/components/  botones, campos y otras piezas de pantalla
  src/features/    lógica de cada parte de la app (hoy, el login)
  src/lib/         código de apoyo
  public/          página base, ícono y datos para instalar la versión web
packages/shared    código compartido (hoy, la paleta de marca)
supabase/
  config.jsonc     configuración del Supabase local
  migrations/      migraciones SQL
  templates/       mails con el código para entrar
  tests/           pruebas de las tablas y sus permisos
  functions/       Edge Functions
vercel.json        configuración para publicar la web en Vercel
```

La versión web sale primero. El mismo código sirve después para App Store y Google Play.

El panel de administración está en la misma app, en `/admins`. La curaduría y los reclamos del marketplace llegan en el MVP 5.

## Qué necesitás

- **Node** 22.13 o más nuevo dentro de la versión 22 (también sirve 24.3+ o 26+). Con nvm: `nvm install`.
- **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** abierto, para correr Supabase en tu computadora.
- **Expo Go** en el celular (opcional, solo para probar la versión nativa), desde App Store o Google Play.
- El celular y la computadora en la **misma red Wi-Fi**, si usás Expo Go.

Todo es gratis. La CLI de Supabase se instala sola con `npm install`.

## Verla en el navegador

Con las dependencias instaladas (`npm install`):

```bash
npm run web
```

Se abre en <http://localhost:8081>. No hace falta Expo Go. Para poder entrar, seguí antes los pasos 2 y 3 de [Correrla en tu celular con Expo Go](#correrla-en-tu-celular-con-expo-go).

## Crear una cuenta de prueba

1. Tocá **Crear una cuenta** y completá nombre, mail y contraseña. En tu computadora sirve cualquier mail inventado.
2. Buscá el código en <http://127.0.0.1:54324>. Ahí llegan los mails de prueba: no salen a internet.
3. Escribilo en la app. Quedás adentro hasta que toques **Cerrar sesión**, en Resumen > **Tu cuenta**.

Los mails traen un código y no un link porque en iPhone el link abre Safari, y Safari no comparte la sesión con la app instalada.

## Antes de abrir el login al público

Esto se configura en el Supabase de la nube, cuando exista:

- **Google:** seguí [Activar «Continuar con Google»](#activar-continuar-con-google).
- **Dirección de la app:** va en la configuración de URL de **Authentication**. Sin eso, Google no puede volver a la app.
- **Mails:** el servicio incluido solo escribe a miembros del equipo, hasta 2 por hora, y en el plan gratis no deja cambiar el texto. Para mandar los códigos a otras personas hace falta [conectar un servicio de mails](https://supabase.com/docs/guides/auth/auth-smtp) y pegar los textos de `supabase/templates/`.
- **Contraseñas:** poné 8 caracteres como mínimo, igual que en `supabase/config.jsonc`.

## Correrla en tu celular con Expo Go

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

**Está bien si** ves «Placard» sobre fondo rosado y el formulario para entrar.

## Probar la carga de fotos

La versión gratis permite 50 prendas por usuaria. Lo controla la base (`check_garment_limit`).

Con `npm run web` andando, entrá con tu cuenta y tocá **Sumar** en la pestaña Placard. Podés elegir hasta 20 fotos juntas. A cada una le pasa esto:

1. **En el teléfono, sin mandar la foto a ningún lado:** avisa si no se ve una prenda o si salió movida, oscura o con mucha luz; le saca el fondo, la centra y mide el color. Si alguien la tiene puesta, deja solo la prenda, sin la piel, el pelo ni el celular; si se ven dos, muestra la más grande y «Es la otra prenda» cambia a la otra. Son modelos gratis; [acá](apps/mobile/public/models/README.md) está de dónde salen. El código está en `apps/mobile/src/lib/photo`.
2. **Con IA:** la función `supabase/functions/analyze-garment` le manda la foto a Gemini (si alguien tiene puesta la prenda, solo la prenda recortada), que completa nombre, tipo, color, temporada y estilo, y avisa si la prenda está cortada o hay más de una. Si en el paso 1 no se vio una prenda, la foto no se manda, salvo que toques «Usar igual». Se activa junto con la de los outfits (ver [Con IA](#con-ia)). Sin ella, los datos se completan a mano.
3. **Confirmás los datos** y se guarda. Si se parece a una prenda que ya tenés, te avisa (`apps/mobile/src/features/garments/duplicates.ts`).

A las prendas cargadas antes se les saca el fondo desde su ficha. Hasta entonces no cuentan para el aviso de repetida.

**Medir las metas del MVP 3:** en Supabase, en **Table Editor**, abrí la vista `ai_accuracy`. Muestra qué porcentaje de cada dato quedó como lo sugirió la IA (la meta es 80) y qué porcentaje de las fotos guardadas había tenido un aviso (`warned_percent`, la meta es menos de 10).

Las fotos van a un espacio privado de Supabase (`garment-photos`). Si ya tenías la base local, sumalo con `npx supabase migration up`, que no borra tus datos.

## Cómo se arman los outfits

En **Crear** se elige entre **Con IA** y **Armarlo yo**. En los dos casos, un outfit es un vestido, o una prenda de arriba y una de abajo, más calzado, abrigo y accesorio si corresponden.

En la base, los outfits se llaman `looks`. Se guardan todos los que muestra la IA, y `saved` marca los que elegiste: así se mide cuántos se guardan (la meta del MVP 2 es 1 de cada 3).

### Guardados y usados

La pestaña tiene tres secciones: **Crear**, **Guardados** (separa los que ya usaste de las ideas sin estrenar) y **Usados** (ordenados por más usados o por los que hace más que no te ponés, con lo que más repetís). Dos outfits con las mismas prendas cuentan como el mismo.

«Lo uso hoy» en un outfit anota un uso del outfit (`look_wears`) y uno de cada prenda (`wear_logs`). Al deshacerlo se conservan los usos que marcaste desde la ficha de una prenda y los de otro outfit del mismo día. Los cálculos están en `apps/mobile/src/features/outfits/history.ts`.

### Armarlo yo

No usa IA ni gasta pedidos. Cada tipo de prenda se cambia por separado, con las flechas o deslizando, y se puede filtrar por temporada, estilo y olvidadas. Las prendas sin temporada o estilo cargados no aparecen cuando filtrás por ese dato. El outfit se guarda en la base recién cuando tocás «Guardar» o «Lo uso hoy», con `source = 'manual'` y sin ocasión ni clima. Está en `apps/mobile/src/features/outfits/outfit-mixer.tsx`.

### Con IA

La función `supabase/functions/build-outfits` le pide los outfits a Gemini. Recibe la ocasión, el clima, la prenda fija y lo que escribiste, y le manda a Google los datos de tus prendas (nombre, tipo, color, temporada, estilo y usos) y los outfits que te gustaron. No manda fotos, ni tu nombre, ni tu mail. Antes de mostrar un outfit revisa que las prendas existan y que tenga sentido.

El primer pedido da 3 outfits. Para pedir 2 más hay que elegir o escribir una indicación (reusar prendas, ropa de esta semana, ropa sin usar hace más de un mes, y otras). Cada pedido cuenta como uno de los 10 por persona y por día (`dailyLimit`); los que fallan no cuentan. Si la IA falla, la app dice por qué.

La función prueba primero con `gemini-3.8-flash` y, si está saturado o sin cupo, con `gemini-3.5-flash-lite`. El plan gratis de Google permite cerca de 20 pedidos por día con el primero y 500 con el segundo, para todas las usuarias juntas. Google no publica esos números: los tuyos están en <https://aistudio.google.com/rate-limit>.

**Activarla en la nube** (una sola vez):

1. Creá una clave gratis en <https://aistudio.google.com/apikey>. No actives la facturación: sin ella, Google no puede cobrarte.
2. En Supabase, en **Edge Functions > Secrets**, sumá `GEMINI_API_KEY` con esa clave.
3. Desde la raíz del repositorio:

   ```bash
   npx supabase db push --remote
   npx supabase functions deploy
   ```

   El segundo publica todas las funciones: la de los outfits y la que mira las fotos de las prendas. Repetilo cada vez que cambie algo en `supabase/functions`.

En el plan gratis, Google puede usar lo que recibe, fotos incluidas, para mejorar sus productos, y lo pueden leer personas. Alcanza para probar con tu ropa; antes de invitar a otras personas hay que pasar al plan pago.

**Probarla en tu computadora:** copiá `supabase/functions/.env.example` como `.env`, completá la clave y corré `npm run functions:serve` con Supabase andando.

**Ver si la IA acierta:** en Supabase, en **Table Editor**, abrí la vista `look_results`. Muestra cuántos outfits de cada tipo se vieron, se guardaron y gustaron. La meta del MVP 2 es que `saved_percent` pase de 33. Los de `rules` son de cuando la app también armaba outfits con reglas. Los de `manual` no sirven para comparar: solo se anotan cuando los guardás o los usás.

## Beta cerrada

**Bienvenida.** La ve una sola vez cada cuenta, también las que ya existían. Lo que elige queda en los datos de su usuario de Supabase (`user_metadata`), sin tablas nuevas: `welcomed_at`, `privacy_version` y `shares_usage`.

**Privacidad.** El texto está en `apps/mobile/src/features/privacy/policy.ts` y se ve en `/privacy`, con o sin cuenta. Es un borrador. Antes de invitar gente: completá `RESPONSIBLE` y `CONTACT`, poné `IS_POLICY_DRAFT` en `false` y cambiá `POLICY_VERSION`. Si la app empieza a usar otro dato u otro servicio, hay que actualizarlo.

**Borrar la cuenta.** Lo hace la función `supabase/functions/delete-account`: primero borra las fotos y después la cuenta, que se lleva todas las tablas. El botón aparece cuando la función está publicada (`npx supabase functions deploy`). No necesita claves.

**Medición con PostHog.** Solo mide en la app publicada, y solo a quien dijo que sí en la bienvenida o en «Tu cuenta». Los eventos están en `apps/mobile/src/lib/analytics.ts`: `app_opened`, `welcome_finished`, `garment_added`, `outfits_built`, `outfit_saved` y `worn_today`. Van con el id de la cuenta, sin nombre ni mail. Si la app falla manda `$exception`, que se ve en **Error tracking**: el tipo de error y las líneas de código, nunca el mensaje, que puede citar lo que alguien escribió (`lib/crash.ts`). Solo lo manda quien dio permiso con la política del 28/12/2026 o una posterior; quienes aceptaron antes pueden volver a tocar «Sí, dale» en «Tu cuenta». La clave está en `apps/mobile/.env.production`: es pública y solo sirve para mandar eventos. En PostHog, los eventos se ven en **Activity**. En **Settings > Project > Privacy**, fijate que no guarde la dirección IP.

**Quién puede entrar.** Cualquiera que tenga la dirección puede crear una cuenta. Para cerrarla, en Supabase apagá **Allow new users to sign up** (en **Authentication > Sign In / Providers**) y prendelo solo mientras se registran las invitadas.

## Panel de administración

Está en `/admins` y también en Resumen > **Tu cuenta**, donde el botón aparece solo para administradoras. Muestra cuentas, activas, cuántas prendas hay en total y en promedio por cuenta, cuántas vuelven, hasta dónde llega cada una, qué se usó, señales de interés en un plan pago y lo que registró PostHog. A las demás personas esa dirección las lleva al inicio.

**Cómo se protege.** La app y el repositorio son públicos, así que el control está en la base: la función `admin_dashboard` solo le responde a quien está en la tabla `admins`, y a esa tabla no se llega desde la app.

**Qué muestra de cada persona.** Los totales cuentan todas las cuentas. El detalle de una cuenta (última actividad, prendas, outfits) sale solo si aceptó compartir cómo usa la app, y con un código en lugar del nombre y el mail. Es lo que promete la app; para cambiarlo hay que cambiar también la política de privacidad y volver a pedir permiso.

**«Activa»** es una cuenta que hizo algo ese día: sumó una prenda, armó un outfit, marcó un uso o le pidió algo a la IA. Abrir la app sin hacer nada no cuenta: eso está en la parte de PostHog.

**Activarlo** (una sola vez):

1. Desde la raíz del repositorio:

   ```bash
   npx supabase db push --remote
   npx supabase functions deploy
   ```

2. En Supabase, en **SQL Editor**, date el acceso con el mail de tu cuenta de Placard:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TU_MAIL';
   ```

   Para sacarle el acceso a alguien, borrá su fila de `admins`.

**Conectar PostHog.** La clave que ya está en la app solo manda eventos. Para leerlos hace falta otra, que es secreta:

1. En PostHog, en la configuración de tu usuario, en **Personal API keys**, creá una con acceso solo a tu proyecto y con un único permiso: **Query**, de lectura.
2. Copiá el número del proyecto: está en la dirección de PostHog, después de `/project/`.
3. En Supabase, en **Edge Functions > Secrets**, cargá `POSTHOG_PERSONAL_API_KEY` (empieza con `phx_`) y `POSTHOG_PROJECT_ID`. No los pongas en Vercel, en el repositorio ni en un chat.

La lee la función `supabase/functions/admin-posthog`, que también controla que seas administradora. Sin los secretos, el resto del panel funciona igual.

## Publicarla en internet

Se publica en Vercel. Se configura una sola vez; después, cada cambio que entra a `main` se publica solo.

1. Entrá a <https://vercel.com/new> con tu cuenta de GitHub.
2. Buscá el repositorio `placard` y tocá **Import**. Si no aparece, dale permiso a Vercel sobre ese repositorio.
3. Dejá **Root Directory** en la raíz del repositorio (`./`). El resto sale de `vercel.json`.
4. Tocá **Deploy**. Al terminar te muestra la dirección, que termina en `.vercel.app`.

El plan gratis (Hobby) es solo para uso personal o no comercial. Antes de que Placard cobre algo hay que pasar al plan Pro (US$ 20 por mes) o mudarse a otro hosting.

Hasta que haya un Supabase en la nube, la versión publicada muestra «Muy pronto». La web publicada no puede usar el Supabase de tu computadora.

### Conectar el Supabase en la nube

1. Creá un proyecto gratis en <https://supabase.com/dashboard>.
2. Creá ahí las tablas, los permisos y el lugar para las fotos. Desde la raíz del repositorio:

   ```bash
   npx supabase login
   npx supabase link
   npx supabase db push --remote
   ```

   El último comando muestra qué migraciones va a aplicar y pide confirmar. Repetilo cada vez que se sume una migración.

3. En Supabase, en **Authentication > Sign In / Providers > Email**, apagá **Confirm email**. El plan gratis no deja cambiar los mails sin un servicio de mails propio, y el mail que trae no incluye el código que pide la app.
4. En Vercel, en **Settings > Environment Variables**, cargá `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (la que empieza con `sb_publishable_`). La clave secreta no va en Vercel.
5. Volvé a publicar: **Deployments**, los tres puntos del último, **Redeploy**.

Antes de invitar a otras personas: configurá un servicio de mails (SMTP) en Supabase, pegá los mails de `supabase/templates` y volvé a prender **Confirm email**. Hasta entonces no funciona «Me olvidé la contraseña».

### Activar «Continuar con Google»

Es gratis. El botón aparece solo en la app cuando terminás, sin volver a publicar. Por ahora funciona únicamente en la versión web.

1. **Dirección de la app.** En Supabase, en **Authentication > URL Configuration**, poné `https://placard-iota.vercel.app` en **Site URL** y `https://placard-iota.vercel.app/**` en **Redirect URLs**.
2. **Dirección de vuelta.** En **Authentication > Sign In / Providers > Google**, copiá la **Callback URL**. Termina en `/auth/v1/callback`. Dejá esa pestaña abierta.
3. **Proyecto de Google.** Entrá a <https://console.cloud.google.com/auth/overview>, creá un proyecto llamado `Placard` y tocá **Get started**. Completá el nombre de la app, tu mail y, en **Audience**, elegí **External**.
4. **Credenciales.** En **Clients**, creá un cliente de tipo **Web application**:
   - **Authorized JavaScript origins:** `https://placard-iota.vercel.app`
   - **Authorized redirect URIs:** la dirección que copiaste en el paso 2.
5. **Unir las dos partes.** Copiá el **Client ID** y el **Client secret** en la pestaña de Supabase, activá Google y guardá. El secreto va solo ahí: no lo pongas en Vercel, en el repositorio ni en un chat.
6. **Abrirlo a otras personas.** En Google, en **Audience**, tocá **Publish app**. Placard pide solo nombre, mail y foto, que no necesitan la revisión de Google.

Quien ya tenía cuenta con mail y contraseña entra a la misma cuenta si usa Google con ese mail. Por eso, antes de invitar a otras personas, volvé a prender **Confirm email**: si no, alguien podría crear antes una cuenta con un mail ajeno.

La pantalla de Google va a decir que entrás a una dirección terminada en `supabase.co`. Para que diga «Placard» hay que [verificar la marca](https://support.google.com/cloud/answer/15549945), y conviene hacerlo con el dominio propio.

Si Google muestra `redirect_uri_mismatch`, la dirección del paso 4 no es igual a la del paso 2.

Para guardarla en la pantalla de inicio:

- **iPhone:** en Safari, Compartir y después «Agregar a inicio».
- **Android:** en Chrome, menú de tres puntos y después «Agregar a la pantalla principal» o «Instalar app».

## Comandos

| Comando                   | Qué hace                                                        |
| ------------------------- | --------------------------------------------------------------- |
| `npm run mobile`          | Arranca la app para Expo Go                                     |
| `npm run web`             | Abre la app en el navegador                                     |
| `npm run build:web`       | Genera la web para publicar, en `apps/mobile/dist`              |
| `npm run check`           | Revisa formato, ESLint, tipos y pruebas. Correlo antes de subir |
| `npm run test`            | Corre las pruebas de la app                                     |
| `npm run format`          | Corrige el formato con Prettier                                 |
| `npm run db:start`        | Levanta Supabase local                                          |
| `npm run db:status`       | Muestra las URLs y claves locales                               |
| `npm run db:reset`        | Borra la base local y vuelve a aplicar las migraciones          |
| `npm run db:test`         | Prueba las tablas y sus permisos en la base local               |
| `npm run functions:serve` | Corre las Edge Functions en tu computadora                      |
| `npm run db:stop`         | Apaga Supabase local (conserva los datos)                       |

Con Supabase corriendo, el panel para ver la base está en <http://127.0.0.1:54323> y los mails de prueba en <http://127.0.0.1:54324>.

Para sumar una librería a la app, usá `npx expo install NOMBRE` dentro de `apps/mobile`: elige la versión compatible con el SDK.

## Variables y secretos

- Todo lo que empieza con `EXPO_PUBLIC_` queda dentro de la app y cualquiera puede leerlo. Ahí solo van la URL, la clave publicable y la clave de proyecto de PostHog.
- Los secretos (Gemini, Mercado Pago, clave secreta de Supabase) van solo en las Edge Functions, en `supabase/functions/.env`.
- Los archivos `.env` no se suben a git. La excepción es `apps/mobile/.env.production`, que solo tiene la clave pública de PostHog. Los `.env.example` sí, sin claves reales.

## Si algo falla

- **«Te falta completar apps/mobile/.env»:** creá el archivo, completá las dos variables y reiniciá con `npm run mobile -- --clear`.
- **«No pudimos conectarnos» al entrar:** fijate si cambió tu IP, si Docker está abierto y si `npm run db:status` responde. Desde el navegador del celular, `http://TU_IP:54321/auth/v1/health` tiene que contestar algo, aunque sea un error de clave.
- **El QR no carga:** revisá que ambos estén en la misma Wi-Fi y que el firewall de la Mac permita conexiones entrantes a Node. En redes que aíslan los dispositivos (como las de la facu), compartí internet desde el celular y volvé a poner la IP nueva.
- **Expo Go dice que el proyecto es incompatible:** la versión de las tiendas soporta un solo SDK de Expo. Cuando pase al 59 hay que actualizar el proyecto: `npx expo install expo@^59.0.0 --fix` dentro de `apps/mobile`.
