// La «nota de bienvenida» de un comercio que contrata (PUBLICIDAD.md § 6, paso 7). Un solo lugar para las instrucciones y las preguntas, que usan el panel
// («Nota con IA» → casilla «Es la bienvenida de un comercio») y el bot de Telegram (mensaje que empieza con «bienvenida» o «/bienvenida»).
// Es una nota de redacción firmada por Hernán, sin rótulo de publicidad: sólo con lo que el comercio dijo. No hay un pedido nuevo a la IA: estas
// instrucciones se suman al mismo pedido de redactar de la nota propia (los dos pedidos de siempre: redactar y verificar).

export const SECCION_BIENVENIDA = 'Balcarce';

/** Las 10 preguntas estándar (docs/propuestas/PUBLICIDAD-PRIMER-COMERCIO.md § 4) y los datos fijos que se les piden. */
export const PREGUNTAS_BIENVENIDA = Object.freeze([
  '¿Quiénes son y cómo se llama el emprendimiento? ¿Quién está detrás?',
  '¿Cuándo y cómo arrancó? ¿Qué hacían antes?',
  '¿Qué hacen o venden, exactamente? ¿Qué es lo que más sale?',
  '¿Qué lo hace distinto de otros lugares de Balcarce?',
  '¿Cómo es un día normal del negocio?',
  'Una anécdota o un cliente que recuerden.',
  '¿Qué significa Balcarce para el negocio? ¿Trabajan con proveedores o productores de acá?',
  '¿Qué les costó más y qué aprendieron?',
  '¿Qué viene: algo nuevo, un proyecto, una temporada fuerte?',
  '¿Dónde los encuentra la gente (dirección, horarios, redes, envíos) y qué promoción le hacen a quien llega por Radar?',
]);

/** Lo que se le suma al pedido de redacción. Manda sobre las reglas de la nota propia si se contradicen (ahí se opina; acá no). */
export const INSTRUCCIONES_BIENVENIDA = `# Esta es la NOTA DE BIENVENIDA de un comercio que se suma a Radar (manda sobre lo anterior si se contradicen)

- Es una nota de redacción, firmada por Hernán, SIN rótulo de publicidad ni de patrocinio, en la sección «${SECCION_BIENVENIDA}». Se presenta al comercio a los lectores: quiénes son, qué hacen, cómo arrancaron.
- Todo sale SOLO de lo que el comercio dijo (texto, audios, enlace). No inventes datos, nombres, cifras, fechas, anécdotas ni lugares, y no completes de memoria. Lo que no está, no se dice.
- Lo que dijeron, entre comillas y atribuido a quien lo dijo («…», cuenta Fulano). Dos o tres citas textuales, sin cambiarles una palabra. Si dicen «el mejor de Balcarce» o algo parecido, va entre comillas y como dicho por ellos, nunca como afirmación de Radar.
- Tono cálido y cercano, en tercera persona, sin opinión de Hernán ni postura: acá no se opina ni se evalúa al comercio.
- Sin promesas de precios, descuentos ni ofertas escritas como hechos de Radar; si ellos cuentan una promoción, va atribuida a ellos y sólo en el cierre. Sin superlativos publicitarios («el mejor», «único», «imperdible», «increíble») dichos por Radar.
- Título con el nombre del comercio y qué hacen; bajada con el dato más propio; cuerpo corto y claro.
- Al final, un último párrafo «Dónde encontrarlos» con la dirección, los horarios y las redes SÓLO si los dieron, tal cual. Si no los dieron, no lo armes.
- Nunca identificar ni nombrar a un menor; las fotos de chicos no se usan. Si el material no alcanza para una nota que se sostenga, devolvé noPublicar con motivo "sin-material".`;

/** El texto de ayuda para Hernán: qué pedirle al comercio. */
export const AYUDA_BIENVENIDA = `Pedile al comercio, por audio o por escrito: ${PREGUNTAS_BIENVENIDA.map((p, i) => `${i + 1}) ${p}`).join(' ')} Además: logo y 5 a 10 fotos horizontales (sin chicos).`;

const ENCABEZADO = /^\s*\/?bienvenida(?:@\w+)?\b[\s:,.\-–—]*/i;

/** ¿El mensaje empieza con «bienvenida» o «/bienvenida»? Devuelve { es, resto } (el texto sin la palabra). Sólo al principio: «la bienvenida fue linda» no cuenta. */
export function marcaDeBienvenida(texto) {
  const t = String(texto ?? '');
  const m = t.match(ENCABEZADO);
  if (!m) return { es: false, resto: t.trim() };
  return { es: true, resto: t.slice(m[0].length).trim() }; // «bienvenidas» no cuenta: el \b exige que la palabra termine ahí
}

/** Si el modo está activo, las instrucciones para sumar al pedido; si no, una lista vacía (así sin el modo no cambia nada). */
export const instruccionesSiBienvenida = (activo) => (activo ? [INSTRUCCIONES_BIENVENIDA] : []);
