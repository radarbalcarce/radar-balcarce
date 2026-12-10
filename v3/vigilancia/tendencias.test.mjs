// Pruebas de las tendencias, sin red: el RSS, el KV y Telegram son falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsearTendencias, elegirTendencias, armarTendencias, franjaDeTendencias, chequearTendencias } from './tendencias.mjs';

const RSS = `<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss"><channel>
<item><title>Dólar blue</title><ht:approx_traffic>2.000+</ht:approx_traffic><ht:news_item><ht:news_item_title>Hoy sube el dólar &amp; la bolsa</ht:news_item_title><ht:news_item_url>https://ex.com/a</ht:news_item_url></ht:news_item></item>
<item><title>Choque en la Ruta 226</title><ht:approx_traffic>500+</ht:approx_traffic><ht:news_item><ht:news_item_title><![CDATA[Choque frontal cerca de Balcarce]]></ht:news_item_title><ht:news_item_url>https://ex.com/b/muy/largo/muy/largo/muy/largo/muy/largo/muy/largo/muy/largo</ht:news_item_url></ht:news_item></item>
<item><title>Caso triste</title><ht:approx_traffic>1.000+</ht:approx_traffic><ht:news_item><ht:news_item_title>Murió un nene de 5 años</ht:news_item_title></ht:news_item></item>
<item><title>Tema solo</title></item>
<item><title>Messi</title><ht:approx_traffic>10.000+</ht:approx_traffic></item>
</channel></rss>`;

test('parsea título, tráfico y noticia (CDATA y entidades)', () => {
  const t = parsearTendencias(RSS);
  assert.equal(t.length, 5);
  assert.deepEqual(t[0], { tema: 'Dólar blue', trafico: '2.000+', titulo: 'Hoy sube el dólar & la bolsa', url: 'https://ex.com/a' });
  assert.equal(t[1].titulo, 'Choque frontal cerca de Balcarce');
  assert.equal(parsearTendencias('basura').length, 0);
});

test('filtra lo que nunca va y pone primero lo de nuestro tono', () => {
  const e = elegirTendencias(parsearTendencias(RSS));
  assert.deepEqual(e.map((t) => t.tema), ['Choque en la Ruta 226', 'Messi', 'Dólar blue', 'Tema solo']);
  assert.ok(!e.some((t) => t.tema === 'Caso triste'));
  assert.equal(elegirTendencias([{ tema: 'x', titulo: 'Se suicidó un joven' }]).length, 0);
});

test('el mensaje: título, ⭐, tráfico, enlace corto y cierre; máximo 8 líneas de temas', () => {
  const l = armarTendencias(parsearTendencias(RSS), '2026-12-10T18:00:00Z');
  assert.equal(l[0], '🔥 Tendencias (15:00)');
  assert.equal(l[2], '⭐ Choque en la Ruta 226 (500+) — Choque frontal cerca de Balcarce');
  assert.ok(l.includes('· Dólar blue (2.000+) — Hoy sube el dólar & la bolsa https://ex.com/a'));
  assert.equal(l.at(-1), 'Para hacer un viral: mandá el link al bot con /viral');
  const muchos = Array.from({ length: 20 }, (_, i) => ({ tema: `T${i}`, trafico: '', titulo: '', url: '' }));
  assert.equal(armarTendencias(muchos, '2026-12-10T18:00:00Z').filter((x) => x.startsWith('·')).length, 8);
  assert.equal(armarTendencias([], '2026-12-10T18:00:00Z'), null);
});

test('las franjas: 9, 15 y 21 de Balcarce, sólo la primera media hora', () => {
  assert.equal(franjaDeTendencias('2026-12-10T12:00:00Z'), '2026-12-10-9');
  assert.equal(franjaDeTendencias('2026-12-10T18:15:00Z'), '2026-12-10-15');
  assert.equal(franjaDeTendencias('2026-12-11T00:00:00Z'), '2026-12-10-21');
  assert.equal(franjaDeTendencias('2026-12-10T12:30:00Z'), null);
  assert.equal(franjaDeTendencias('2026-12-10T13:00:00Z'), null);
});

function deps({ activas = true, xml = RSS, decir = true } = {}) {
  const kv = {}; const dichos = [];
  return { kv, dichos, ahora: () => '2026-12-10T18:00:00Z', tendencias: { activas, traer: async () => { if (xml === 'tira') throw new Error('x'); return xml; } },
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

test('apagado, fuera de hora o con el RSS caído: no manda nada y no tira', async () => {
  assert.equal(await chequearTendencias(deps({ activas: false })), null);
  const roto = deps({ xml: 'tira' }); assert.equal((await chequearTendencias(roto)).enviado, false); assert.equal(roto.dichos.length, 0);
  const vacio = deps({ xml: 'no es rss' }); await chequearTendencias(vacio); assert.equal(vacio.dichos.length, 0);
  assert.equal(await chequearTendencias(deps(), '2026-12-10T13:00:00Z'), null);
});
