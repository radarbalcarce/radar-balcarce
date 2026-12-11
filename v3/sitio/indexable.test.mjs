import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexable, esAutomaticaNacional } from './indexable.mjs';
import { sitemapDelMes, rss } from './vistas/xml.mjs';
import { sitemapNoticias } from './vistas/agentes.mjs';
import { paginaDeNota } from './vistas/nota.mjs';

const n = (extra = {}) => ({ id: 'abc1234', titulo: 'Una nota', seccion: 'Argentina', firma: 'Radar Balcarce', autoria: '', fuentes: [{ medio: 'Clarín', url: 'https://clarin.com/x' }], ficha: null, slug: 'una-nota', publicada: '2026-12-10T12:00:00.000Z', cuerpo: ['Uno.'], ...extra });

test('indexable: automática nacional no; automática de Balcarce sí; propia de Hernán en Tecnología sí; Sehace sí; clima no (como hoy)', () => {
  assert.equal(indexable(n()), false);
  assert.equal(indexable(n({ firma: 'Redacción Radar Balcarce, escrita con IA a partir de 3 fuentes y verificada contra ellas' })), false, 'las migradas del sistema viejo también');
  assert.equal(indexable(n({ seccion: 'Balcarce' })), true);
  assert.equal(indexable(n({ seccion: 'Tecnología', firma: 'Hernán Accomo', autoria: 'redaccion' })), true);
  assert.equal(indexable(n({ seccion: 'Tecnología', firma: 'Hernán Accomo' })), true, 'la firma de una persona alcanza');
  assert.equal(indexable(n({ seccion: 'Tecnología', autoria: 'redaccion', fuentes: [{ medio: 'Se hace', url: 'https://sehace.com/blog/x/' }] })), true);
  assert.equal(indexable(n({ seccion: 'Tecnología', fuentes: [{ medio: 'Se hace', url: 'https://sehace.com/blog/x/' }] })), true, 'Sehace se reconoce por la fuente');
  assert.equal(indexable(n({ id: 'clima-2026-12-10', seccion: 'Balcarce', ficha: { marca: { tipo: 'clima-diario' }, indexar: false } })), false);
});

test('indexable: efemérides y repasos propios sí, aunque no sean de Balcarce', () => {
  assert.equal(indexable(n({ id: 'efemeride-2026-11-12', seccion: 'Cultura', autoria: 'redaccion' })), true);
  assert.equal(indexable(n({ id: 'efemeride20261102', seccion: 'Cultura', firma: 'Nota de Radar Balcarce armada con las efemérides de nuestro calendario, las mismas del video «Un día como hoy», publicado a las 09:36.' })), true);
  assert.equal(indexable(n({ seccion: 'Argentina', firma: 'Nota de Radar Balcarce: el texto del repaso publicado en nuestras redes.' })), true);
  assert.equal(esAutomaticaNacional(null), false);
});

test('los mapas sólo ofrecen lo indexable; el RSS sigue con todas', () => {
  const notas = [n({ id: 'nac0001', slug: 'nacional' }), n({ id: 'bal0001', slug: 'local', seccion: 'Balcarce' }), n({ id: 'pro0001', slug: 'propia', seccion: 'Tecnología', firma: 'Hernán Accomo', autoria: 'redaccion' })];
  const mapa = sitemapDelMes(notas);
  assert.ok(!mapa.includes('/nacional') && mapa.includes('/local') && mapa.includes('/propia'), mapa);
  const news = sitemapNoticias(notas, new Date('2026-12-10T13:00:00.000Z'));
  assert.ok(!news.includes('/nacional') && news.includes('/local') && news.includes('/propia'), news);
  assert.ok(rss(notas).includes('/nacional'), 'las notas siguen en el RSS');
});

test('la página de una automática nacional: noindex,follow; una indexable no lleva noindex', () => {
  const sin = paginaDeNota(n(), { indexar: false, seguirEnlaces: true, contexto: {} });
  assert.match(sin, /<meta name="robots" content="noindex,follow">/);
  const con = paginaDeNota(n({ seccion: 'Balcarce' }), { indexar: true, contexto: {} });
  assert.doesNotMatch(con, /noindex/);
});
