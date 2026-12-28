// Text of the privacy policy. It says what the app does today: when that changes
// (another service, more data), change it here and give it a new version.

export const POLICY_VERSION = '2026-12-28';
/** The first version that says that crashes are recorded. */
export const CRASHES_POLICY_VERSION = '2026-12-28';

/** Shows a notice at the top. Remove it once the text is approved. */
export const IS_POLICY_DRAFT = true;

// Required by law before inviting anyone.
const RESPONSIBLE = '[falta: nombre y apellido, y domicilio]';
const CONTACT = '[falta: mail de contacto]';

type Section = { title: string; paragraphs?: string[]; items?: string[] };

export const POLICY: Section[] = [
  {
    title: 'En pocas palabras',
    items: [
      'Tus prendas, tus fotos y tus outfits los ves solo vos dentro de la app.',
      'No vendemos tus datos ni mostramos publicidad.',
      'Podés borrar tu cuenta cuando quieras, desde Resumen, en «Tu cuenta».',
    ],
  },
  {
    title: 'Quién cuida tus datos',
    paragraphs: [
      `La responsable de Placard es ${RESPONSIBLE}. Por cualquier duda o pedido, escribí a ${CONTACT}.`,
    ],
  },
  {
    title: 'Qué guardamos',
    items: [
      'Tu nombre y tu mail. La contraseña se guarda cifrada y nadie puede leerla. Si entrás con Google, recibimos los datos básicos de tu perfil: nombre, mail y foto.',
      'Las prendas que cargás: la foto ya recortada, el nombre, el tipo, el color, la temporada y el estilo. También unos números que resumen cómo se ve, para avisarte si la cargás dos veces, y qué datos sugirió la IA.',
      'Qué días usaste cada prenda y cada outfit, los outfits que te armamos, los que guardaste y los que te gustaron.',
      'Lo que escribís cuando pedís un outfit a la IA, y cuántas veces por día la usás.',
    ],
    paragraphs: [
      'Los usamos para que la app funcione y para saber si las sugerencias aciertan. Solo el mail y la contraseña, o tu cuenta de Google, son obligatorios para entrar. El nombre lo pedimos para saludarte. Las prendas las cargás solo si querés.',
    ],
  },
  {
    title: 'Las fotos y la inteligencia artificial',
    paragraphs: [
      'Sacar el fondo, medir el color y revisar si la foto salió bien pasa en tu teléfono.',
      'Cuando la IA está activada, le mandamos a Gemini, de Google, la foto de la prenda para completar sus datos. Si en la foto no se ve una prenda, no la mandamos salvo que toques «Usar igual». Para armar outfits con IA le mandamos los datos de tus prendas y lo que escribiste, sin fotos. Nunca le mandamos tu nombre ni tu mail.',
      'Hoy usamos el plan gratis de Google: puede usar lo que recibe para mejorar sus productos, y lo pueden ver personas que trabajan para Google. Por eso, que en la foto se vea solo la ropa, y no escribas datos personales en los pedidos.',
    ],
  },
  {
    title: 'Cómo usás la app',
    paragraphs: [
      'Solo si nos das permiso, registramos con PostHog cuándo abrís la app, cuándo terminás la bienvenida, cuándo sumás una prenda, armás o guardás un outfit y tocás «Lo uso hoy». Si la app falla, también registramos qué tipo de error fue y en qué parte del código pasó, sin el mensaje del error. Va con un código de tu cuenta, sin tu nombre, tu mail, tus fotos ni lo que escribís. Podés cambiar de idea en «Tu cuenta».',
      'Quien administra Placard ve totales de todas las cuentas juntas, por ejemplo cuántas se usaron en la semana o cuántas prendas se sumaron. La actividad de una cuenta en particular la ve solo si diste ese permiso, y con un código, sin tu nombre ni tu mail.',
      'No usamos cookies de publicidad. En tu teléfono guardamos solo lo necesario para que no tengas que entrar cada vez.',
    ],
  },
  {
    title: 'Con quién los compartimos',
    items: [
      'Supabase guarda tu cuenta, tus prendas y tus fotos.',
      'Vercel publica la app y recibe datos técnicos de la conexión, como la dirección IP.',
      'Google recibe lo que contamos en la parte de inteligencia artificial.',
      'PostHog recibe los datos de uso, solo con tu permiso.',
    ],
    paragraphs: [
      'Son empresas que nos prestan el servicio, con servidores fuera de la Argentina. Quien administra Placard puede entrar a la base de datos para resolver problemas. También entregaríamos datos si nos lo ordena la Justicia.',
    ],
  },
  {
    title: 'Cuánto tiempo',
    paragraphs: [
      'Los guardamos mientras tengas tu cuenta. Al borrarla se borran tu nombre, tu mail, tus prendas, las fotos, los usos y los outfits, y no se pueden recuperar. Los datos de uso que hayas compartido quedan en PostHog hasta un año, con un código que ya no lleva a ninguna cuenta. Lo que recibió Google sigue sus propios plazos.',
    ],
  },
  {
    title: 'Tus derechos',
    paragraphs: [
      `Podés pedirnos una copia de tus datos, corregirlos o borrarlos, gratis. Las prendas y la cuenta las manejás desde la app; para lo demás, escribí a ${CONTACT}.`,
      'La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley N.º 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.',
    ],
  },
  {
    title: 'Edad y cambios',
    paragraphs: [
      'Placard es para mayores de 18 años. Si cambiamos algo importante de esta política, te avisamos en la app antes de que empiece a valer.',
    ],
  },
];
