// Pruebas de la medición por publicación: qué se lista en Meta, el pedido junto con caída a uno por uno, lo que aprende, Buffer, el SQL (contra SQLite de verdad) y el texto. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { listarPublicaciones, piezasPorId, conTipo, medirUna, medirTodas, medirBuffer, numerosDeBuffer, sqlParaGuardar, textoParaTelegram, medirPublicaciones } from './medir-publicaciones.mjs';
import { METRICAS_META } from './comparar-formatos.mjs';

const AHORA = new Date('2026-11-27T00:07:00Z'); // 21:07 del 26/11 en Balcarce
const hace = (h) => new Date(AHORA.getTime() - h * 3600e3).toISOString();

/** Un cliente de Meta de mentira que contesta por camino. */
function clienteDe(rutas, pedidos = []) {
  return {
    async pagina() { return { tokenPagina: 'TP', instagramId: 'IG' }; },
    async pedir(camino, { conToken, params }) {
      pedidos.push({ camino, params, conToken });
      for (const [patron, r] of rutas) if (patron.test(camino)) { const x = typeof r === 'function' ? r(params, camino) : r; if (x instanceof Error) throw x; return x; }
      throw new Error(`sin ruta para ${camino}`);
    },
  };
}

test('listarPublicaciones: reels y posteos de 7 días, historias sólo vivas, sin repetir y sin reels duplicados como posteo', async () => {
  const cliente = clienteDe([
    [/^IG\/media$/, { data: [
      { id: 'r1', media_product_type: 'REELS', timestamp: hace(3).replace('Z', '+0000').replace('.000', ''), caption: 'Reel', permalink: 'https://instagram.com/reel/r1' },
      { id: 'p1', media_product_type: 'FEED', timestamp: hace(30) },
      { id: 'viejo', media_product_type: 'REELS', timestamp: hace(24 * 9) },
    ] }],
    [/^IG\/stories$/, { data: [{ id: 's1', timestamp: hace(2) }, { id: 's1', timestamp: hace(2) }] }],
    [/^PAG\/video_reels$/, { data: [{ id: 'fr1', created_time: hace(5), permalink_url: '/reel/fr1' }] }],
    [/^PAG\/stories$/, { data: [
      { post_id: 'fsp1', media_id: 'fsv1', media_type: 'video', creation_time: String(Math.floor((AHORA.getTime() - 3600e3) / 1000)) },
      { post_id: 'fsp2', media_id: 'foto2', media_type: 'photo', creation_time: hace(4) },
      { post_id: 'vieja', media_id: 'v', media_type: 'video', creation_time: hace(30) },
    ] }],
    [/^PAG\/published_posts$/, { data: [{ id: 'fp1', created_time: hace(6), message: 'Nota', status_type: 'added_photos' }, { id: 'fpr', created_time: hace(5), status_type: 'added_video' }] }],
  ]);
  const { pubs, fallas } = await listarPublicaciones(cliente, { ahora: AHORA, paginaId: 'PAG', instagramId: 'IG', tokenPagina: 'TP' });
  assert.deepEqual(fallas, []);
  assert.deepEqual(pubs.map((p) => `${p.red}/${p.formato}/${p.id}`).sort(), [
    'facebook/historia/fsp2', 'facebook/historia/fsv1', 'facebook/posteo/fp1', 'facebook/reel/fr1', 'instagram/historia/s1', 'instagram/posteo/p1', 'instagram/reel/r1',
  ]);
  assert.equal(pubs.find((p) => p.id === 'fsp2').catalogo, 'posteo', 'la historia de foto se mide como posteo');
  assert.equal(pubs.find((p) => p.id === 'fr1').enlace, 'https://www.facebook.com/reel/fr1');
});

test('listarPublicaciones: si una lista falla, las otras salen igual', async () => {
  const cliente = clienteDe([[/^IG\/media$/, new Error('(#10) sin permiso')], [/./, { data: [] }]]);
  const { pubs, fallas } = await listarPublicaciones(cliente, { ahora: AHORA, paginaId: 'PAG', instagramId: 'IG' });
  assert.equal(pubs.length, 0);
  assert.match(fallas.join(' '), /listar Instagram \(reels y posteos\): \(#10\) sin permiso/);
});

test('conTipo: la pieza sale de las acciones de la tabla piezas; lo demás es «a mano, viral u otro» o «posteo de nota»', () => {
  const porId = piezasPorId([{ pieza: 'noticia1', acciones: JSON.stringify([{ red: 'facebook', tipo: 'REELS', estado: 'ok', id: 'fr1' }, { red: 'facebook', tipo: 'STORIES', estado: 'ok', id: 'fsv1' }]) }]);
  const xs = conTipo([
    { red: 'facebook', formato: 'reel', id: 'fr1' }, { red: 'facebook', formato: 'historia', id: 'otro', otroId: 'fsv1' },
    { red: 'instagram', formato: 'reel', id: 'x' }, { red: 'facebook', formato: 'posteo', id: 'y' },
  ], porId);
  assert.deepEqual(xs.map((x) => x.tipo), ['repaso de la mañana', 'repaso de la mañana', 'a mano, viral u otro', 'posteo de nota']);
});

test('medirUna: todas juntas en un pedido; si Meta rechaza, de a una con alternativos; aprende para la siguiente', async () => {
  const pedidos = [];
  const cliente = clienteDe([[/\/video_insights$/, (params) => {
    const ms = params.metric.split(',');
    if (ms.length > 1 && ms.includes('post_total_media_view_unique')) throw new Error('(#100) The value must be a valid insights metric');
    if (params.metric === 'post_total_media_view_unique') throw new Error('(#100) The value must be a valid insights metric');
    if (params.metric === 'post_video_likes_by_reaction_type') return { data: [{ name: params.metric, values: [{ value: {} }] }] };
    return { data: ms.map((name) => ({ name, values: [{ value: name === 'post_video_avg_time_watched' ? 4210 : 10 }] })) };
  }]], pedidos);
  const aprendido = new Map();
  const pub = { red: 'facebook', formato: 'reel', id: 'V1' };
  const r = await medirUna(cliente, pub, { tokenPagina: 'TP', aprendido });
  assert.equal(r.metricas.reproducciones, 10);
  assert.equal(r.metricas.alcance, 10, 'cayó al alternativo total_video_impressions_unique');
  assert.equal(r.metricas.reacciones, 0, 'un objeto vacío de reacciones es cero');
  assert.equal(r.metricas.tiempo_prom, 4.21, 'milisegundos a segundos');
  assert.equal(pedidos[0].params.period, 'lifetime');
  assert.equal(pedidos[0].conToken, 'TP');
  // La segunda publicación del mismo tipo: UN solo pedido, con los nombres que anduvieron.
  const antes = pedidos.length;
  const r2 = await medirUna(cliente, { ...pub, id: 'V2' }, { tokenPagina: 'TP', aprendido });
  assert.equal(pedidos.length - antes, 1);
  assert.ok(!pedidos.at(-1).params.metric.includes('post_total_media_view_unique'));
  assert.equal(r2.metricas.alcance, 10);
  assert.deepEqual(r2.fallas, []);
});

test('medirTodas: no repite la misma falla con distintos ids', async () => {
  const cliente = clienteDe([[/./, new Error('(#100) Tried accessing nonexisting field (insights)')]]);
  const pubs = ['111111111111', '222222222222'].map((id) => ({ red: 'instagram', formato: 'historia', id, publicada: hace(1) }));
  const r = await medirTodas(cliente, pubs, { ahora: AHORA });
  assert.equal(r.medidas.length, 2);
  assert.equal(r.fallas.length, Object.keys(METRICAS_META.instagram.historia.pedir).length);
});

test('Buffer: descubre la forma de las métricas y toma sólo TikTok, YouTube y X de los últimos días', async () => {
  const consultas = [];
  const pedirFn = async (q) => {
    consultas.push(q);
    if (q.includes('__type(name: "Post")')) return { ok: true, datos: { __type: { fields: [{ name: 'metrics', type: { kind: 'LIST', ofType: { kind: 'OBJECT', name: 'PostMetric' } } }] } } };
    if (q.includes('__type(name: "PostMetric")')) return { ok: true, datos: { __type: { fields: [{ name: 'type', type: { kind: 'SCALAR', name: 'String' } }, { name: 'value', type: { kind: 'SCALAR', name: 'Float' } }, { name: 'extra', type: { kind: 'OBJECT', name: 'X' } }] } } };
    if (q.includes('organizations')) return { ok: true, datos: { account: { organizations: [{ id: 'ORG' }] } } };
    if (q.includes('channels')) return { ok: true, datos: { channels: [{ id: 'c1', service: 'tiktok' }, { id: 'c2', service: 'twitter' }, { id: 'c3', service: 'instagram' }] } };
    return { ok: true, datos: { posts: { edges: [
      { node: { id: 'b1', channelId: 'c1', sentAt: hace(5), metrics: [{ type: 'Views', value: 120 }, { type: 'Likes', value: 4 }] } },
      { node: { id: 'b2', channelId: 'c2', sentAt: hace(5), metrics: [] } },
      { node: { id: 'b3', channelId: 'c3', sentAt: hace(5), metrics: [{ type: 'views', value: 9 }] } },
      { node: { id: 'b4', channelId: 'c1', sentAt: hace(24 * 10), metrics: [{ type: 'views', value: 9 }] } },
    ] } } };
  };
  const r = await medirBuffer(pedirFn, { ahora: AHORA });
  assert.deepEqual(r.medidas.map((m) => [m.red, m.id, m.metricas]), [['tiktok', 'b1', { views: 120, likes: 4 }]]);
  assert.ok(consultas.at(-1).includes('metrics { type value }'));
  assert.deepEqual(numerosDeBuffer({ views: 3, nombre: 'x' }), { views: 3 });
  const mal = await medirBuffer(async () => ({ ok: false, motivo: 'HTTP 401' }));
  assert.equal(mal.medidas.length, 0);
  assert.match(mal.fallas[0], /Buffer: HTTP 401/);
});

test('sqlParaGuardar: funciona en SQLite, actualiza sin duplicar, no pisa con vacío y suma los totales del día', () => {
  const db = new DatabaseSync(':memory:');
  const m = (id, formato, metricas, publicada = hace(2)) => ({ red: 'instagram', id, formato, tipo: "Un día como hoy's", pieza: null, publicada, enlace: null, metricas, medida: AHORA.toISOString() });
  db.exec(sqlParaGuardar([m('s1', 'historia', { reproducciones: 40, alcance: 30 }), m('s2', 'historia', { reproducciones: 10 }), m('r1', 'reel', { reproducciones: 100 })], { ahora: AHORA }));
  db.exec(sqlParaGuardar([m('s1', 'historia', {}), m('r1', 'reel', { reproducciones: 150 })], { ahora: AHORA }));
  const fila = (id) => db.prepare('SELECT metricas, tipo, dia FROM metricas_publicaciones WHERE id = ?').get(id);
  assert.deepEqual(JSON.parse(fila('s1').metricas), { reproducciones: 40, alcance: 30 }, 'lo vacío no pisa');
  assert.deepEqual(JSON.parse(fila('r1').metricas), { reproducciones: 150 });
  assert.equal(fila('r1').tipo, "Un día como hoy's");
  assert.equal(fila('r1').dia, '2026-11-26');
  const est = Object.fromEntries(db.prepare("SELECT metrica, valor FROM estadisticas WHERE dia = '2026-11-26'").all().map((f) => [f.metrica, f.valor]));
  assert.equal(est.ig_historias_vistas, 50);
  assert.equal(est.ig_historias_alcance, 30);
  assert.equal(est.ig_reels_reproducciones, 150);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM metricas_publicaciones').get().c, 3);
});

test('textoParaTelegram: por red y formato, lo más visto y cuántas fallas', () => {
  const medidas = [
    { red: 'instagram', formato: 'reel', tipo: 'repaso de la mañana', publicada: hace(3), metricas: { reproducciones: 300, alcance: 200 } },
    { red: 'instagram', formato: 'historia', tipo: 'clima de la mañana', publicada: hace(10), metricas: { reproducciones: 80 } },
    { red: 'facebook', formato: 'reel', tipo: 'a mano, viral u otro', publicada: hace(5), metricas: { reproducciones: 900 } },
    { red: 'facebook', formato: 'reel', tipo: 'viejo', publicada: hace(50), metricas: { reproducciones: 5000 } },
  ];
  const t = textoParaTelegram({ medidas, fallas: ['x'] }, { ahora: AHORA });
  assert.match(t, /Instagram: 1 reel con 300 reproducciones \(alcance 200\); 1 historia con 80 vistas\./);
  assert.match(t, /Facebook: 1 reel con 900 reproducciones\./);
  assert.match(t, /Lo más visto: a mano, viral u otro \(reel de Facebook\) 900; repaso de la mañana/);
  assert.doesNotMatch(t, /5\.000/);
  assert.match(t, /No se pudieron leer 1 dato/);
});

test('medirPublicaciones de punta a punta; si Meta no da la página, no tira', async () => {
  const cliente = clienteDe([
    [/^IG\/media$/, { data: [{ id: 'r1', media_product_type: 'REELS', timestamp: hace(3) }] }],
    [/^r1\/insights$/, (params) => ({ data: params.metric.split(',').map((name) => ({ name, total_value: { value: 7 } })) })],
    [/./, { data: [] }],
  ]);
  const r = await medirPublicaciones({ cliente, ahora: AHORA, paginaId: 'PAG', filas: [{ pieza: 'efemeride', acciones: [{ red: 'instagram', id: 'r1', estado: 'ok' }] }] });
  assert.equal(r.medidas.length, 1);
  assert.equal(r.medidas[0].tipo, 'Un día como hoy');
  assert.equal(r.medidas[0].metricas.reproducciones, 7);
  assert.equal(r.medidas[0].metricas.tiempo_prom, 0.01);
  const roto = await medirPublicaciones({ cliente: { async pagina() { throw new Error('token vencido'); } }, ahora: AHORA, paginaId: 'PAG' });
  assert.deepEqual(roto.medidas, []);
  assert.match(roto.fallas[0], /token vencido/);
});
