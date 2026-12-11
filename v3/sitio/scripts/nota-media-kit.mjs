// La nota del media kit: «Publicitá en Radar Balcarce». Es una nota propia (origen 'redaccion', firmada por Hernán Accomo, sección Balcarce, con placa).
// `/publicidad` redirige acá y el aviso propio («Tu comercio acá») también. Este archivo es la única fuente del texto:
//   node v3/sitio/scripts/nota-media-kit.mjs [--vista=<id de borrador>]     (con --vista también arma scripts/salida/vista-previa-<id>.sql para ver la nota en un borrador sin tocar la publicada); escribe scripts/salida/nota-media-kit.sql y docs/propuestas/NOTA-MEDIA-KIT.md (no toca la base)
//   npx wrangler d1 execute radar-nucleo --remote --file=v3/sitio/scripts/salida/nota-media-kit.sql     (lo corre una persona, ANTES de desplegar el redirect)
// Correrlo de nuevo actualiza el texto y deja la fecha de salida original.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ID = 'mediakit';
export const SLUG = 'publicita-en-radar-balcarce';
export const FIRMA = 'Hernán Accomo';

// Las imágenes de la nota (las dibuja scripts/imagenes-media-kit.mjs; el workflow «sitio» las sube a R2 y el sitio las sirve en /fotos-notas/). Desde el 10/12/2026 llevan los precios.
const URL_FOTOS = 'https://radarbalcarce.com/fotos-notas/';
const C = JSON.parse(readFileSync(fileURLToPath(new URL('./crecimiento-media-kit.json', import.meta.url)), 'utf8'));
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const diaLargo = (d) => `${+d.slice(8, 10)} de ${MESES[+d.slice(5, 7) - 1]}`;
const CORTE = `${diaLargo(C.corte)} de ${C.corte.slice(0, 4)}`;
/** Las descargas (PDF). Los sube el workflow «sitio» a R2 desde v3/sitio/media-kit/*.pdf. */
export const URL_MEDIA_KIT_PDF = `${URL_FOTOS}mediakit-2026-12-v2.pdf`;
export const URL_PREGUNTAS_PDF = `${URL_FOTOS}preguntas-bienvenida-2026-12-v2.pdf`;

export const FOTO_DE_PORTADA = { url: `${URL_FOTOS}mediakit-12-portada.png?v=2`, alt: 'Publicitá en Radar Balcarce: tres planes por mes, de $ 10.000, $ 20.000 y $ 45.000, y el WhatsApp 2266 51-1612', credito: 'Radar Balcarce', ancho: 1200, alto: 630 };
// Todas llevan esPlaca: true (sin recorte 16:9) y lamina: true (aunque sean altas, a todo el ancho de la nota): son láminas con letra, y el sitio las muestra enteras (sin el recorte 16:9 de las fotos de nota). Desde el 11/12/2026 son anchas (1080 px, en dos o tres columnas), para que la nota no quede tan larga (pedido de Hernán).
const LAMINAS_EN_CUERPO = [
  { url: `${URL_FOTOS}mediakit-12-crecimiento.png?v=3`, alt: `Radar Balcarce en números al ${CORTE}: ${miles(C.seguidores.total)} seguidores, ${miles(C.vistas30.total)} vistas en 30 días, ${miles(C.vistas30.sitio)} lecturas del sitio y ${miles(C.notas.ultimos30)} notas, con la evolución de los seguidores y de las vistas por día`, ancho: 1080, alto: 1190, despuesDe: 2 },
  { url: `${URL_FOTOS}mediakit-12-planes.png?v=3`, alt: 'Los tres planes: $ 10.000, $ 20.000 (el recomendado) y $ 45.000 por mes, con lo que incluye cada uno, y la bienvenida', ancho: 1080, alto: 1210, despuesDe: 4 },
  { url: `${URL_FOTOS}mediakit-bienvenida.png?v=3`, alt: 'La bienvenida para todos los comercios: una nota, un reel y una historia', ancho: 1080, alto: 901, despuesDe: 9 },
  { url: `${URL_FOTOS}mediakit-clima.png?v=3`, alt: 'El clima de hoy llega con tu comercio: la voz, la franja del video y el recuadro arriba de la nota del clima', ancho: 1080, alto: 759, despuesDe: 10 },
  { url: `${URL_FOTOS}mediakit-lugares-tapa.png?v=3`, alt: 'Captura de la tapa del sitio con cada espacio de aviso marcado: T1, T2, T3 y T4', ancho: 1080, alto: 1056, despuesDe: 11 },
  { url: `${URL_FOTOS}mediakit-lugares-paginas.png?v=3`, alt: 'Capturas de una nota, una sección y la página del clima con los espacios N2, S1, S2 y C1 marcados, y la tabla de todos los espacios', ancho: 1080, alto: 1265, despuesDe: 12 },
  { url: `${URL_FOTOS}mediakit-donde.png?v=3`, alt: 'Dónde se ve tu aviso en el sitio y en las redes, y cómo arrancar', ancho: 1080, alto: 863, despuesDe: 13 },
];
export const FOTOS_EN_CUERPO = LAMINAS_EN_CUERPO.map((f) => ({ ...f, esPlaca: true, lamina: true }));

export const NOTA = {
  titulo: 'Publicitá en Radar Balcarce: tres planes desde $ 10.000 por mes',
  bajada: 'Tu comercio en el sitio y en las redes de Radar. Elegís un plan, nos escribís por WhatsApp y arrancamos juntos.',
  enDosLineas: 'Hay tres planes por mes, de diciembre de 2026 a marzo de 2027: $ 10.000, $ 20.000 y $ 45.000. Y cuando te sumás, contamos tu historia con una nota, un reel y una historia. Escribinos por WhatsApp al 2266 51-1612.',
  cuerpo: [
    'Radar Balcarce es un medio digital con noticias, clima, farmacias de turno y agenda todos los días, en el sitio y en siete redes, y todo lo que subimos en video lleva voz. Si tenés un comercio, un emprendimiento o un servicio, hay lugar para vos en Radar. Y si tu comercio es de otra ciudad, también sos bienvenido.',
    `Estamos creciendo todos los días: cada vez más gente nos lee, nos mira y nos sigue. Estos son nuestros números al ${CORTE}, para que veas con quiénes vas a estar.`,
    'Cómo los contamos: sumamos las vistas de Facebook, Instagram, YouTube, TikTok y el sitio de los últimos 30 días. También publicamos en X, Threads y Bluesky, pero todavía no medimos esas redes y no las sumamos. Los números son reales y se actualizan.',
    'Armamos tres planes por mes, con precios de diciembre de 2026 a marzo de 2027: $ 10.000, $ 20.000 (el recomendado) y $ 45.000, uno al lado del otro. En todos, cuando te sumás, contamos tu historia.',
    'El plan de $ 10.000 por mes trae un banner rotativo en el sitio, dos historias tuyas en nuestras redes y dos días de clima auspiciado.',
    'El de $ 20.000 por mes suma un banner rotativo, cuatro historias, seis días de clima auspiciado y un posteo de tu promoción en Facebook e Instagram.',
    'Y el de $ 45.000 por mes es el más completo: banner en más lugares del sitio, ocho historias, clima auspiciado tres veces por semana (doce días), dos posteos y un reel de tu promoción.',
    'Qué es cada cosa. El banner es un aviso con tu logo en la portada, en las notas y en las secciones. El clima auspiciado es el recuadro «El clima de hoy llega con tu comercio» en la nota del clima y la voz que lo dice en el reel de cada mañana. Las historias las armás vos y nos las mandás hechas: las compartimos en nuestras redes. El posteo y el reel de tu promoción los armamos nosotros con lo que nos mandes.',
    'La bienvenida es parte de cualquier plan. Cuando tu comercio se suma, contamos tu historia: hacemos una nota sobre tu emprendimiento, un reel y una historia que cuenta esa nota. Se hace una sola vez. La nota cuenta tu historia con tus palabras: nada que vos no hayas dicho.',
    'El clima auspiciado es lo más visto. El reel del clima empieza con la voz diciendo «El clima de hoy llega con tu comercio», y en el video una franja muestra tu comercio y tu Instagram. En el diario, un recuadro con tu nombre queda arriba de la nota diaria del clima (sale todas las mañanas a las 7:30) y de la página /clima. Cada día lleva un solo auspiciante y se reserva por orden de llegada.',
    'Así se ve tu aviso en el sitio. En la tapa hay un espacio fijo arriba de las noticias (T1) y tres rotativos: después de las notas de la grilla (T2), en la columna del costado (T3) y al pie (T4). Los rotativos se reparten por igual entre todos los que pautan; el fijo no rota y es para un solo comercio por mes. Estas son capturas reales, con cada espacio marcado.',
    'En cada nota hay un espacio al pie (N2), y arriba (N1) si hay un comercio fijo. En cada sección, uno fijo arriba de la lista (S1) y uno al pie (S2). El auspicio del clima (C1) va arriba de la nota del clima y de /clima. Los espacios azules (A1, A2 y A3) son avisos de Google: no se venden. Esta es la tabla completa:',
    'Para arrancar, escribinos por WhatsApp al 2266 51-1612 o por mail a contacto@radarbalcarce.com y contanos qué plan te interesa. Te pedimos el logo, algunas fotos del local y de lo que hacés, tus datos (dirección, horarios, redes) y, si querés, la promoción que quieras difundir. Después te pasamos unas preguntas para la nota, que podés contestar por audio o por escrito.',
    `[Bajá el media kit (PDF)](${URL_MEDIA_KIT_PDF})`,
    `[Bajá las preguntas para tu nota de bienvenida (PDF)](${URL_PREGUNTAS_PDF})`,
    'Todo aviso va marcado como «Publicidad» y separado de las noticias. Quien pauta no decide qué publicamos. Consultanos sin compromiso por nuestras redes o por WhatsApp. Y todo se puede charlar: si querés sumar algo, sacar otra cosa o armar un plan distinto para una fecha especial, lo armamos a medida. Te esperamos.',
  ],
  seccion: 'Balcarce',
  ficha: { que: 'Planes de publicidad de Radar Balcarce', quien: 'Radar Balcarce', donde: 'WhatsApp 2266 51-1612 y contacto@radarbalcarce.com', cuando: 'Precios por mes, de diciembre de 2026 a marzo de 2027',
    numeros: [
      { valor: '$ 10.000', unidad: 'por mes', que: 'plan básico', fuente: 'Radar Balcarce' }, { valor: '$ 20.000', unidad: 'por mes', que: 'plan recomendado', fuente: 'Radar Balcarce' }, { valor: '$ 45.000', unidad: 'por mes', que: 'plan completo', fuente: 'Radar Balcarce' },
      { valor: miles(C.seguidores.total), unidad: 'seguidores', que: 'en Facebook e Instagram', fuente: `Radar Balcarce, al ${CORTE}` },
    ], cronologia: [], faltaSaber: [] },
};

// Un precio no se parte en dos renglones («$» arriba y «10.000» abajo): espacio duro entre el signo y el número.
const sinCorte = (t) => t.replace(/\$ (?=\d)/g, () => '$\u00A0');
for (const k of ['titulo', 'bajada', 'enDosLineas']) NOTA[k] = sinCorte(NOTA[k]);
NOTA.cuerpo = NOTA.cuerpo.map(sinCorte);

const q = (v) => (v == null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const AHORA = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

/** El SQL que inserta la nota (o actualiza su texto si ya está) y su fila de sitio_notas. Las mismas columnas que el bot de Telegram (redaccion/telegram/nota-propia.mjs). */
export function sqlDeLaNota() {
  const n = NOTA;
  const redes = JSON.stringify({ eleccion: 'solo-web', confirmada: true, por: 'defecto' });
  const verificacion = JSON.stringify({ oracionesQuitadas: [], reescrita: false, propia: true });
  return `-- La nota del media kit (v3/sitio/scripts/nota-media-kit.mjs). Se puede correr más de una vez: actualiza el texto y no cambia la fecha.
INSERT INTO notas (id, historia_id, creada, titulo, bajada, cuerpo, seccion, en_dos_lineas, ficha, no_publicar, verificacion, foto, fuentes, fecha_hecho, firma, pedidos, estado, origen, slug, publicada_en, redes)
VALUES (${q(ID)}, ${q('redaccion-' + ID)}, ${AHORA}, ${q(n.titulo)}, ${q(n.bajada)}, ${q(JSON.stringify(n.cuerpo))}, ${q(n.seccion)}, ${q(n.enDosLineas)}, ${q(JSON.stringify(n.ficha))}, NULL, ${q(verificacion)}, ${q(JSON.stringify(FOTO_DE_PORTADA))}, '[]', ${AHORA}, ${q(FIRMA)}, 0, 'publicada', 'redaccion', ${q(SLUG)}, ${AHORA}, ${q(redes)})
ON CONFLICT(id) DO UPDATE SET titulo = excluded.titulo, bajada = excluded.bajada, cuerpo = excluded.cuerpo, en_dos_lineas = excluded.en_dos_lineas, ficha = excluded.ficha, foto = excluded.foto, firma = excluded.firma, estado = 'publicada';
INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra)
VALUES (${q(ID)}, ${q(SLUG)}, (SELECT creada FROM notas WHERE id = ${q(ID)}), 'redaccion', ${q(JSON.stringify({ fotosEnCuerpo: FOTOS_EN_CUERPO }))})
ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, origen = 'redaccion', extra = excluded.extra;
`;
}

/** La VISTA PREVIA: carga este mismo contenido en un borrador (por ejemplo rpubl01) sin tocar la nota publicada. Cambia sólo la fila de ese borrador (estado 'borrador'), conserva ficha.vista y su slug. */
export function sqlDeVistaPrevia(borrador) {
  const n = NOTA;
  if (!/^[a-z0-9]{2,40}$/i.test(borrador)) throw new Error('id de borrador no válido');
  const ficha = q(JSON.stringify(n.ficha));
  return `-- Vista previa de la nota del media kit en el borrador ${borrador}. NO toca la nota publicada (id ${ID}).
UPDATE notas SET titulo = ${q(n.titulo)}, bajada = ${q(n.bajada)}, cuerpo = ${q(JSON.stringify(n.cuerpo))}, en_dos_lineas = ${q(n.enDosLineas)},
  foto = ${q(JSON.stringify([{ ...FOTO_DE_PORTADA, r2: 'mediakit-12-portada.png' }]))},
  ficha = json_set(${ficha}, '$.vista', json(json_extract(ficha, '$.vista'))), firma = ${q(FIRMA)}, seccion = ${q(n.seccion)}
WHERE id = ${q(borrador)} AND estado = 'borrador' AND origen = 'redaccion';
INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra)
SELECT id, slug, creada, 'redaccion', ${q(JSON.stringify({ fotosEnCuerpo: FOTOS_EN_CUERPO }))} FROM notas WHERE id = ${q(borrador)} AND estado = 'borrador'
ON CONFLICT(id) DO UPDATE SET extra = excluded.extra;
`;
}

/** El texto para que Hernán lo lea. */
export function textoParaLeer() {
  const n = NOTA;
  return `# Nota del media kit (para leer)

*Esta es la nota que reemplaza a la página \`/publicidad\` (que ahora redirige acá) y a la que lleva el aviso «Tu comercio acá». Sección ${n.seccion}, firma «${FIRMA}», con una imagen de portada y siete láminas adentro (con los precios y los números de crecimiento; se dibujan con \`scripts/imagenes-media-kit.mjs\`). Dirección: \`radarbalcarce.com/nota/${SLUG}-${ID}\`. El texto sale de \`v3/sitio/scripts/nota-media-kit.mjs\`: si querés cambiar algo, se cambia ahí y se vuelve a correr el SQL.*

---

**${n.titulo}**

*${n.bajada}*

En dos líneas: ${n.enDosLineas}

${n.cuerpo.join('\n\n')}

*${FIRMA}*
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const aqui = (r) => fileURLToPath(new URL(r, import.meta.url));
  writeFileSync(aqui('./salida/nota-media-kit.sql'), sqlDeLaNota());
  writeFileSync(aqui('../../../docs/propuestas/NOTA-MEDIA-KIT.md'), textoParaLeer());
  const borrador = (process.argv.find((a) => a.startsWith('--vista=')) ?? '').slice(8);
  if (borrador) { writeFileSync(aqui(`./salida/vista-previa-${borrador}.sql`), sqlDeVistaPrevia(borrador)); console.log(`Listo: scripts/salida/vista-previa-${borrador}.sql (sólo toca ese borrador)`); }
  console.log('Listo: scripts/salida/nota-media-kit.sql y docs/propuestas/NOTA-MEDIA-KIT.md');
}
