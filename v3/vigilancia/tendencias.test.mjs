// Pruebas de los virales (YouTube + curiosos de Google Noticias), sin red: los videos, los RSS, el KV y Telegram son falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsearNoticias, elegirVideos, elegirCuriosos, armarTendencias, franjaDeTendencias, chequearTendencias, urlDeConsulta, CONSULTAS } from './tendencias.mjs';

const AHORA = '2026-12-10T18:00:00Z'; // 15:00 en Balcarce
const hace = (h) => new Date(new Date(AHORA).getTime() - h * 3_600_000).toISOString();
const video = (id, titulo, categoria, vistas, h, extra = {}) => ({ id, titulo, canal: `Canal ${id}`, categoria: String(categoria), vistas, publicado: hace(h), duracionSeg: 600, url: `https://www.youtube.com/watch?v=${id}`, ...extra });

const VIDEOS = [
  video('m1', 'Canción nueva (video oficial)', 10, 9_000_000, 10),
  video('d1', 'Golazo de Colapinto en el karting', 17, 120_000, 4, { duracionSeg: 45, url: 'https://www.youtube.com/shorts/d1' }),
  video('e1', 'Se rió con el perro del vecino', 23, 500_000, 20),
  video('n1', 'Noticiero de la mañana completo', 25, 800_000, 5),
  video('n2', 'Rescataron a un perro en una ruta', 25, 90_000, 6),
  video('p1', 'Boca vs River: resumen', 17, 2_000_000, 3),
  video('x1', 'Murió un nene en un accidente', 24, 300_000, 3),
  video('g1', 'Tutorial de cocina', 26, 400_000, 3),
  video('v1', 'Mural del lobo marino en Mar del Plata', 22, 30_000, 2),
];

const NOTICIAS_A = `<?xml version="1.0"?><rss><channel>
<item><title>Saturnino, el lobo marino de Mar del Plata, tiene su mural - Diario Uno</title><link>https://news.google.com/rss/articles/AAA</link></item>
<item><title>Inflación de noviembre: qué dijo el Indec - Ámbito</title><link>https://news.google.com/rss/articles/BBB</link></item>
<item><title>Dólar blue hoy: cuánto cotiza - Clarín</title><link>https://news.google.com/rss/articles/CCC</link></item>
</channel></rss>`;
const NOTICIAS_B = `<?xml version="1.0"?><rss><channel>
<item><title>Saturnino, el lobo marino de Mar del Plata, tiene su mural - La Capital</title><link>https://news.google.com/rss/articles/DDD</link></item>
<item><title>Rescataron a un perro atrapado en un pozo - Infobae</title><link>https://news.google.com/rss/articles/EEE</link></item>
<item><title>Murió un bebé en un incendio - TN</title><link>https://news.google.com/rss/articles/FFF</link></item>
</channel></rss>`;
const noticias = (...xmls) => xmls.flatMap((x) => parsearNoticias(x));

test('las consultas de Google Noticias son RSS de búsqueda con hl, gl y ceid de Argentina', () => {
  assert.ok(CONSULTAS.includes('Balcarce when:1d'));
  assert.equal(urlDeConsulta('viral when:1d'), 'https://news.google.com/rss/search?q=viral%20when%3A1d&hl=es-419&gl=AR&ceid=AR:es-419');
});

test('parsea Noticias (CDATA, entidades, título sin medio) y no tira con basura', () => {
  const n = parsearNoticias(NOTICIAS_A.replace('Inflación', 'Inflación &amp; <![CDATA[precios]]>'));
  assert.equal(n.length, 3);
  assert.equal(n[0].tema, 'Saturnino, el lobo marino de Mar del Plata, tiene su mural');
  assert.equal(n[0].medio, 'Diario Uno');
  assert.equal(n[0].url, 'https://news.google.com/rss/articles/AAA');
  assert.match(n[1].tema, /Inflación & precios/);
  assert.equal(parsearNoticias('basura').length, 0);
  assert.equal(parsearNoticias(null).length, 0);
});

test('videos: sin música, ruido ni muertes; Noticias y el resto sólo con nuestro tono; por vistas por hora', () => {
  const ids = elegirVideos(VIDEOS, AHORA).map((v) => v.id);
  assert.deepEqual(ids, ['e1', 'd1', 'n2', 'v1'].sort((a, b) => ids.indexOf(a) - ids.indexOf(b)));
  assert.ok(!ids.includes('m1') && !ids.includes('p1') && !ids.includes('x1') && !ids.includes('n1') && !ids.includes('g1'));
  // vistas por hora: e1 25.000, d1 30.000, n2 15.000, v1 15.000 -> d1 primero
  assert.equal(ids[0], 'd1');
  assert.equal(elegirVideos(VIDEOS, AHORA, 2).length, 2);
  assert.deepEqual(elegirVideos(null, AHORA), []);
});

test('curiosos: sin repetidos entre consultas, sin dólar ni muertes de menores, ⭐ primero', () => {
  const e = elegirCuriosos(noticias(NOTICIAS_A, NOTICIAS_B));
  assert.deepEqual(e.map((t) => t.tema), ['Saturnino, el lobo marino de Mar del Plata, tiene su mural', 'Rescataron a un perro atrapado en un pozo', 'Inflación de noviembre: qué dijo el Indec']);
  assert.ok(e[0].estrella && e[1].estrella && !e[2].estrella);
  assert.equal(elegirCuriosos(noticias(NOTICIAS_A, NOTICIAS_B), 1).length, 1);
});

test('el tono nuevo lleva ⭐', () => {
  for (const t of ['Saturnino, lobo marino', 'Un mural homenaje', 'Emotivo rescate', 'Publicidad de Messi', 'tráiler nuevo', 'Scaloni y Tevez', 'Un golazo', 'Qué jugada', 'Un dron filmó', 'Cortaron la ruta']) {
    assert.equal(elegirCuriosos([{ tema: t, titulo: t, url: 'u', medio: 'm' }])[0].estrella, true, t);
  }
  assert.equal(elegirCuriosos([{ tema: 'Boca y River', titulo: '', url: '', medio: '' }])[0].estrella, false);
});

test('el mensaje: encabezado, las dos secciones, enlaces directos y pie', () => {
  const l = armarTendencias(VIDEOS, AHORA, noticias(NOTICIAS_A, NOTICIAS_B));
  const texto = l.join('\n');
  assert.equal(l[0], '🔥 Para virales de las 15:00');
  assert.ok(l.includes('🎬 Videos que más crecen en YouTube (Argentina)'));
  assert.ok(l.includes('😮 Curiosos y virales en las noticias'));
  assert.ok(l.includes('▪️ Golazo de Colapinto en el karting'));
  assert.ok(l.includes('📺 Canal d1 · 120.000 vistas · hace 4 h'));
  assert.ok(l.includes('🔗 https://www.youtube.com/shorts/d1'));
  assert.ok(l.includes('⭐ Saturnino, el lobo marino de Mar del Plata, tiene su mural'));
  assert.ok(l.includes('📰 Diario Uno'));
  assert.ok(l.includes('🔗 https://news.google.com/rss/articles/AAA'));
  assert.ok(l.includes('🔹 Inflación de noviembre: qué dijo el Indec'));
  assert.ok(texto.indexOf('🎬') < texto.indexOf('😮'));
  assert.equal(l.at(-2), 'Para hacer un viral: mandá el link al bot con /viral.');
  assert.equal(l.at(-1), 'Para TikTok e Instagram: TikTok Creative Center y el Centro de inspiración de Meta Business Suite.');
  assert.ok(!/Tendencias de las|Trends/.test(texto));
  assert.equal(armarTendencias([], AHORA, []), null);
  assert.equal(armarTendencias(null, AHORA), null);
});

test('con una sola fuente sale su sección y no la otra', () => {
  const soloVideos = armarTendencias(VIDEOS, AHORA, []).join('\n');
  assert.match(soloVideos, /🎬/);
  assert.doesNotMatch(soloVideos, /😮/);
  const soloNoticias = armarTendencias(null, AHORA, noticias(NOTICIAS_B)).join('\n');
  assert.match(soloNoticias, /😮/);
  assert.doesNotMatch(soloNoticias, /🎬/);
});

test('hasta 6 de cada lista y siempre entra en 4096', () => {
  const P = ['manzana','tractor','guitarra','volcan','bufanda','cohete','pirata','faro','tambor','jirafa','sombrero','molino','ballena','pizarron','cometa','laguna','piano','ventana','escalera','mercado'];
  const muchos = P.map((p, i) => video(`v${i}`, `${p} ${P[(i + 7) % 20]} ${P[(i + 3) % 20]} ${'T'.repeat(300)}`, 24, 1000 + i, 5, { url: `https://www.youtube.com/watch?v=${'Z'.repeat(1500)}${i}` }));
  const noti = P.map((p, i) => ({ tema: `${p} ${P[(i + 9) % 20]} ${P[(i + 5) % 20]} viral`, titulo: '', url: 'https://news.google.com/rss/articles/' + 'Z'.repeat(1500), medio: 'M' }));
  assert.equal(elegirVideos(muchos, AHORA).length, 6);
  assert.equal(elegirCuriosos(noti).length, 6);
  assert.ok(armarTendencias(muchos, AHORA, noti).join('\n').length <= 4096);
});

test('las franjas: 9, 15 y 21 de Balcarce, sólo la primera media hora', () => {
  assert.equal(franjaDeTendencias('2026-12-10T12:00:00Z'), '2026-12-10-9');
  assert.equal(franjaDeTendencias('2026-12-10T18:15:00Z'), '2026-12-10-15');
  assert.equal(franjaDeTendencias('2026-12-11T00:00:00Z'), '2026-12-10-21');
  assert.equal(franjaDeTendencias('2026-12-10T12:30:00Z'), null);
  assert.equal(franjaDeTendencias('2026-12-10T13:00:00Z'), null);
});

function deps({ activas = true, datos = { videos: VIDEOS, noticias: [NOTICIAS_A, NOTICIAS_B] }, decir = true } = {}) {
  const kv = {}; const dichos = [];
  return { kv, dichos, ahora: () => AHORA, tendencias: { activas, traer: async () => { if (datos === 'tira') throw new Error('x'); return datos; } },
    decir: async (m) => { dichos.push(m); return decir; }, leer: async (k) => kv[k] ?? null, guardar: async (k, v) => { kv[k] = v; } };
}

test('manda una sola vez por franja, y sólo si Telegram lo entregó', async () => {
  const d = deps();
  assert.equal((await chequearTendencias(d)).enviado, true);
  assert.equal((await chequearTendencias(d)).enviado, false);
  assert.equal(d.dichos.length, 1);
  assert.equal(d.kv.tendencias.franja, '2026-12-10-15');
  const f = deps({ decir: false });
  await chequearTendencias(f); await chequearTendencias(f);
  assert.equal(f.dichos.length, 2); // reintenta
});

test('una fuente caída usa la otra; las dos caídas, apagado o fuera de hora: no manda y no tira', async () => {
  const soloNoticias = deps({ datos: { videos: null, noticias: [NOTICIAS_A, null, NOTICIAS_B] } });
  assert.equal((await chequearTendencias(soloNoticias)).enviado, true);
  assert.match(soloNoticias.dichos[0][0], /Saturnino/);
  assert.doesNotMatch(soloNoticias.dichos[0][0], /🎬/);
  const soloVideos = deps({ datos: { videos: VIDEOS, noticias: [null, null] } });
  assert.equal((await chequearTendencias(soloVideos)).enviado, true);
  assert.match(soloVideos.dichos[0][0], /Golazo de Colapinto/);
  assert.equal(await chequearTendencias(deps({ activas: false })), null);
  for (const datos of ['tira', null, { videos: null, noticias: [null, null] }, { videos: [], noticias: ['basura'] }]) {
    const d = deps({ datos }); assert.equal((await chequearTendencias(d)).enviado, false); assert.equal(d.dichos.length, 0);
  }
  assert.equal(await chequearTendencias(deps(), '2026-12-10T13:00:00Z'), null);
});
