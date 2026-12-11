// Pruebas de las tendencias, sin red: los RSS, el KV y Telegram son falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsearTendencias, parsearNoticias, elegirTendencias, armarTendencias, franjaDeTendencias, chequearTendencias, enlaceDeBusqueda } from './tendencias.mjs';

const RSS = `<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss"><channel>
<item><title>Dólar blue</title><ht:approx_traffic>2.000+</ht:approx_traffic><ht:news_item><ht:news_item_title>Hoy sube el dólar &amp; la bolsa</ht:news_item_title><ht:news_item_url>https://ex.com/a</ht:news_item_url></ht:news_item></item>
<item><title>Choque en la Ruta 226</title><ht:approx_traffic>500+</ht:approx_traffic><ht:news_item><ht:news_item_title><![CDATA[Choque frontal cerca de Balcarce]]></ht:news_item_title><ht:news_item_url>https://ex.com/b</ht:news_item_url></ht:news_item></item>
<item><title>Caso triste</title><ht:approx_traffic>1.000+</ht:approx_traffic><ht:news_item><ht:news_item_title>Murió un nene de 5 años</ht:news_item_title></ht:news_item></item>
<item><title>Tema solo</title></item>
<item><title>Faustino Oro</title><ht:approx_traffic>10.000+</ht:approx_traffic></item>
</channel></rss>`;

const NOTICIAS = `<?xml version="1.0"?><rss><channel>
<item><title>Rescataron a un perro atrapado en un pozo - Diario Uno</title><link>https://news.google.com/rss/articles/AAA</link></item>
<item><title>Inflación de noviembre: qué dijo el Indec - Ámbito</title><link>https://news.google.com/rss/articles/BBB</link></item>
<item><title>Faustino Oro gana el torneo de ajedrez - Clarín</title><link>https://news.google.com/rss/articles/CCC</link></item>
</channel></rss>`;

const tema = (t) => ({ tema: t, trafico: '', titulo: '', url: '', origen: 'trends' });
const temas = (lista) => lista.map((t) => t.tema);
const AHORA = '2026-12-10T18:00:00Z';

test('parsea Trends (CDATA, entidades) y Noticias (título sin medio)', () => {
  const t = parsearTendencias(RSS);
  assert.equal(t.length, 5);
  assert.deepEqual(t[0], { tema: 'Dólar blue', trafico: '2.000+', titulo: 'Hoy sube el dólar & la bolsa', url: 'https://ex.com/a', origen: 'trends' });
  assert.equal(t[1].titulo, 'Choque frontal cerca de Balcarce');
  assert.equal(parsearTendencias('basura').length, 0);
  const n = parsearNoticias(NOTICIAS);
  assert.equal(n.length, 3);
  assert.equal(n[0].tema, 'Rescataron a un perro atrapado en un pozo');
  assert.equal(n[0].medio, 'Diario Uno');
  assert.equal(n[0].url, 'https://news.google.com/rss/articles/AAA');
  assert.equal(parsearNoticias(null).length, 0);
});

test('filtra lo que nunca va y pone primero lo de nuestro tono', () => {
  const e = elegirTendencias(parsearTendencias(RSS));
  assert.deepEqual(temas(e), ['Choque en la Ruta 226', 'Faustino Oro', 'Tema solo']);
  assert.ok(e[0].estrella && e[1].estrella && !e[2].estrella);
  assert.equal(elegirTendencias([{ tema: 'x', titulo: 'Se suicidó un joven' }]).length, 0);
  assert.equal(elegirTendencias([{ tema: 'Murió un bebé en un incendio', titulo: '' }]).length, 0);
});

test('filtros nuevos: dólar, quinielas, horóscopo, clima ajeno, partidos y obituarios', () => {
  const malos = ['dólar blue hoy', 'Cotización del dólar', 'Riesgo país', 'quiniela de tucumán', 'Quini 6 resultados', 'Loto', 'Tómbola', 'Brinco', 'horóscopo de hoy', 'Pronóstico del tiempo en Córdoba',
    'boca vs river', 'Boca contra River', 'River - Racing', 'Posiciones de la Liga', 'Independiente resultado', 'Lanús en vivo', 'dónde ver Argentina', 'a qué hora juega Boca', 'Murió un vecino de Tandil', 'Falleció el comerciante'];
  for (const m of malos) assert.equal(elegirTendencias([tema(m)]).length, 0, m);
  // el clima de Balcarce y lo que contiene «contra» como palabra común sí quedan
  assert.equal(elegirTendencias([tema('Pronóstico de tormenta en Balcarce')]).length, 1);
  assert.equal(elegirTendencias([tema('Medidas contra la inflación')]).length, 1);
});

test('el tono nuevo lleva ⭐', () => {
  for (const t of ['Faustino Oro', 'campeón argentino', 'récord de ajedrez', 'Rescate de un caballo', 'Colapinto', 'Lobo de Ruta', 'granizo', 'Turismo Carretera', 'video viral', 'emprendedor de Balcarce']) {
    assert.equal(elegirTendencias([tema(t)])[0].estrella, true, t);
  }
  assert.equal(elegirTendencias([tema('Boca y River')])[0].estrella, false);
});

test('sin repetir temas entre Trends y Noticias', () => {
  const e = elegirTendencias(parsearTendencias(RSS), parsearNoticias(NOTICIAS));
  assert.deepEqual(temas(e), ['Choque en la Ruta 226', 'Faustino Oro', 'Tema solo', 'Rescataron a un perro atrapado en un pozo', 'Inflación de noviembre: qué dijo el Indec']);
});

test('el mensaje: un bloque por tema separado por línea en blanco, enlace de noticia o búsqueda', () => {
  const l = armarTendencias(parsearTendencias(RSS), AHORA, parsearNoticias(NOTICIAS));
  assert.equal(l[0], '🔥 Tendencias de las 15:00');
  assert.equal(l[1], '⭐ = sirve para un viral nuestro');
  assert.deepEqual(l.slice(2, 6), ['', '⭐ Choque en la Ruta 226 (500+)', '📰 Choque frontal cerca de Balcarce', '🔗 https://ex.com/b']);
  const i = l.indexOf('⭐ Faustino Oro (10.000+)');
  assert.ok(i > 0);
  assert.equal(l[i + 1], '🔗 ' + enlaceDeBusqueda('Faustino Oro')); // sin noticia: búsqueda
  assert.equal(l[i - 1], '');
  assert.ok(l.includes('🔹 Tema solo'));
  assert.ok(l.includes('🔹 Inflación de noviembre: qué dijo el Indec'));
  assert.ok(l.includes('📰 Inflación de noviembre: qué dijo el Indec - Ámbito'));
  assert.ok(l.includes('🔗 https://news.google.com/rss/articles/BBB'));
  assert.equal(l.at(-1), 'Para hacer un viral: mandá el link al bot con /viral');
  assert.match(enlaceDeBusqueda('Faustino Oro'), /^https:\/\/news\.google\.com\/search\?q=Faustino%20Oro&hl=es-419&gl=AR&ceid=AR:es-419$/);
  assert.equal(armarTendencias([], AHORA, []), null);
});

test('completa hasta 10 con Noticias y nunca pasa de 12; entra en 4096', () => {
  const P = ['manzana','tractor','guitarra','volcan','bufanda','cohete','pirata','faro','tambor','jirafa','sombrero','molino','ballena','pizarron','cometa','laguna','piano','ventana','escalera','mercado','cascada','puente','relampago','biblioteca','castillo','tren','isla','payaso','bosque','nube'];
  const trends = P.slice(0, 4).map((p, i) => tema(p + ' ' + P[i + 4]));
  const noticias = P.slice(8).map((p, i) => ({ tema: p + ' ' + P[(i + 13) % 30] + ' ' + P[(i + 21) % 30], trafico: '', titulo: 'T'.repeat(300), url: 'https://news.google.com/rss/articles/' + 'Z'.repeat(2000), origen: 'noticias' }));
  const e = elegirTendencias(trends, noticias);
  assert.equal(e.length, 12);
  assert.equal(e.filter((t) => t.origen === 'trends').length, 4);
  const poco = elegirTendencias(trends.slice(0, 2), noticias.slice(0, 8));
  assert.ok(poco.length >= 10);
  const l = armarTendencias(trends, AHORA, noticias);
  assert.ok(l.join('\n').length <= 4096);
});

test('las franjas: 9, 15 y 21 de Balcarce, sólo la primera media hora', () => {
  assert.equal(franjaDeTendencias('2026-12-10T12:00:00Z'), '2026-12-10-9');
  assert.equal(franjaDeTendencias('2026-12-10T18:15:00Z'), '2026-12-10-15');
  assert.equal(franjaDeTendencias('2026-12-11T00:00:00Z'), '2026-12-10-21');
  assert.equal(franjaDeTendencias('2026-12-10T12:30:00Z'), null);
  assert.equal(franjaDeTendencias('2026-12-10T13:00:00Z'), null);
});

function deps({ activas = true, rss = { trends: RSS, noticias: NOTICIAS }, decir = true } = {}) {
  const kv = {}; const dichos = [];
  return { kv, dichos, ahora: () => AHORA, tendencias: { activas, traer: async () => { if (rss === 'tira') throw new Error('x'); return rss; } },
    decir: async (m) => { dichos.push(m); return decir; }, leer: async (k) => kv[k] ?? null, guardar: async (k, v) => { kv[k] = v; } };
}

test('manda una sola vez por franja, y sólo si Telegram lo entregó', async () => {
  const d = deps();
  assert.equal((await chequearTendencias(d)).enviado, true);
  assert.equal((await chequearTendencias(d)).enviado, false);
  assert.equal(d.dichos.length, 1);
  const f = deps({ decir: false });
  await chequearTendencias(f); await chequearTendencias(f);
  assert.equal(f.dichos.length, 2); // reintenta
});

test('un RSS caído usa el otro; los dos caídos, apagado o fuera de hora: no manda y no tira', async () => {
  const soloNoticias = deps({ rss: { trends: null, noticias: NOTICIAS } });
  assert.equal((await chequearTendencias(soloNoticias)).enviado, true);
  assert.match(soloNoticias.dichos[0][0], /Rescataron a un perro/);
  const soloTrends = deps({ rss: { trends: RSS, noticias: null } });
  assert.equal((await chequearTendencias(soloTrends)).enviado, true);
  assert.match(soloTrends.dichos[0][0], /Choque en la Ruta 226/);
  assert.equal(await chequearTendencias(deps({ activas: false })), null);
  for (const rss of ['tira', { trends: null, noticias: null }, { trends: 'no es rss', noticias: 'basura' }]) {
    const d = deps({ rss }); assert.equal((await chequearTendencias(d)).enviado, false); assert.equal(d.dichos.length, 0);
  }
  assert.equal(await chequearTendencias(deps(), '2026-12-10T13:00:00Z'), null);
});
