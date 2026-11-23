// La prueba de tarjetas de enlace en Facebook (22/11/2026): cuándo se prende, qué posteo sale como tarjeta (uno por día, lo más contado del país, automático), cómo se publica (POST /feed con
// `link` y el mismo texto sin la dirección), cómo se anota y la comparación de resultados. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crearRedes } from './redes.mjs';
import { crearCliente } from './meta.mjs';
import { baseDePrueba, guardarNota, metaDeMentira } from './ayuda-pruebas.mjs';
import { rangoDeLaPrueba, pruebaActivaHoy, saleComoTarjeta, esTarjeta, MARCA_TARJETA } from './prueba-tarjeta.mjs';
import { textoFacebook, textoFacebookTarjeta, enlaceDeLaTarjeta } from './texto.mjs';
import { nombreDePlaca, claveR2DePlaca } from './placa-clave.mjs';
import { comparar, separar, filasDeD1, compararTarjetas, texto as textoInforme, MIN_POSTEOS } from './comparar-tarjetas.mjs';

const leer = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const FOTO = { url: 'https://radarbalcarce.com/fotos-notas/a.jpg', credito: 'Muni', ancho: 1200, alto: 900 };
const NACIONAL = { id: 'n1', titulo: 'Titular nacional', enDosLineas: 'Qué pasó y qué sigue.', seccion: 'Política', foto: FOTO, medios: 8 };

test('FB_PRUEBA_TARJETA: rango inclusive de días de Balcarce; vacío, ausente o mal escrito = apagada; wrangler.toml la trae para el 23 al 27/11', () => {
  assert.deepEqual(rangoDeLaPrueba({ FB_PRUEBA_TARJETA: '2026-11-23..2026-11-27' }), { desde: '2026-11-23', hasta: '2026-11-27' });
  for (const mal of [undefined, '', 'si', '2026-11-27..2026-11-23', '2026-13-40..2026-13-41', '2026-11-23']) assert.equal(rangoDeLaPrueba({ FB_PRUEBA_TARJETA: mal }), null, String(mal));
  const env = { FB_PRUEBA_TARJETA: '2026-11-23..2026-11-27' };
  assert.equal(pruebaActivaHoy(env, '2026-11-22'), false); assert.equal(pruebaActivaHoy(env, '2026-11-23'), true);
  assert.equal(pruebaActivaHoy(env, '2026-11-27'), true); assert.equal(pruebaActivaHoy(env, '2026-11-28'), false);
  assert.deepEqual(rangoDeLaPrueba({ FB_PRUEBA_TARJETA: /^FB_PRUEBA_TARJETA = "([^"]*)"/m.exec(leer('./wrangler.toml'))[1] }), { desde: '2026-11-23', hasta: '2026-11-27' });
});

test('saleComoTarjeta: sólo lo más contado del país, automático, con foto, una por día y con tope de errores', () => {
  const env = { FB_PRUEBA_TARJETA: '2026-11-23..2026-11-27' };
  const base = { env, dia: '2026-11-24', nota: NACIONAL, tipo: 'nacional', hechas: [] };
  assert.equal(saleComoTarjeta(base), true);
  assert.equal(saleComoTarjeta({ ...base, env: {} }), false, 'apagada');
  assert.equal(saleComoTarjeta({ ...base, dia: '2026-11-30' }), false, 'fuera de los días');
  assert.equal(saleComoTarjeta({ ...base, tipo: 'local' }), false, 'Balcarce no');
  assert.equal(saleComoTarjeta({ ...base, nota: { ...NACIONAL, propia: true } }), false, 'las notas propias no');
  assert.equal(saleComoTarjeta({ ...base, nota: { ...NACIONAL, forzada: true } }), false, 'lo pedido a mano no');
  assert.equal(saleComoTarjeta({ ...base, nota: { ...NACIONAL, foto: null } }), false, 'sin foto no hay tarjeta');
  const tarjeta = (estado) => ({ red: 'facebook', estado, texto: `x\n${MARCA_TARJETA}` });
  assert.equal(saleComoTarjeta({ ...base, hechas: [tarjeta('ok')] }), false, 'ya hubo una hoy');
  assert.equal(saleComoTarjeta({ ...base, hechas: [tarjeta('enviando')] }), false);
  assert.equal(saleComoTarjeta({ ...base, hechas: [{ red: 'facebook', estado: 'ok', texto: 'normal' }] }), true, 'un posteo normal no cuenta como tarjeta');
  assert.equal(saleComoTarjeta({ ...base, hechas: [tarjeta('error')] }), true, 'un error se reintenta');
  assert.equal(saleComoTarjeta({ ...base, hechas: [tarjeta('error'), tarjeta('error')] }), false, 'dos errores: vuelve al posteo de siempre');
});

test('el mensaje de la tarjeta es el del posteo sin la dirección ni su frase; el enlace va con utm_campaign=tarjeta', () => {
  const normal = textoFacebook(NACIONAL);
  const tarjeta = textoFacebookTarjeta(NACIONAL);
  assert.ok(!/https?:\/\//.test(tarjeta));
  assert.ok(tarjeta.startsWith('Titular nacional\n\nQué pasó y qué sigue.'));
  assert.ok(tarjeta.includes('#Balcarce #RadarBalcarce'));
  for (const linea of tarjeta.split('\n\n')) assert.ok(normal.includes(linea), `«${linea}» está en el posteo normal`);
  const enlace = enlaceDeLaTarjeta(NACIONAL);
  assert.match(enlace, /^https:\/\/radarbalcarce\.com\/nota\/titular-nacional-n1\?/);
  assert.match(enlace, /utm_campaign=tarjeta/); assert.match(enlace, /utm_source=facebook/); assert.match(enlace, /utm_content=n1/);
});

// ---- por el Worker: la vuelta publica la tarjeta con POST /feed ----

const AHORA = new Date('2026-11-24T14:00:00.000Z'); // 11:00 en Balcarce
const hace = (min) => new Date(AHORA.getTime() - min * 60_000).toISOString();
const META = [
  [/^GET 1254237411116171$/, { name: 'Radar Balcarce', access_token: 'TP', instagram_business_account: { id: 'ig1', username: 'radarbalcarce' } }],
  [/^POST 1254237411116171\/photos$/, { post_id: 'fb_foto' }],
  [/^POST 1254237411116171\/feed$/, { id: 'fb_tarjeta' }],
  [/^POST ig1\/media$/, { id: 'cont1' }],
  [/^GET cont1$/, { status_code: 'FINISHED' }],
  [/^POST ig1\/media_publish$/, { id: 'ig_1' }],
  [/published_posts|^GET ig1\/media$/, { data: [] }],
];
function armar(extra = {}, reglas = META) {
  const base = baseDePrueba();
  const meta = metaDeMentira(reglas);
  const objetos = new Map();
  const PLACAS = {
    async list({ prefix }) { return { objects: [...objetos.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }; },
    async head(k) { return objetos.has(k) ? { key: k } : null; }, async get(k) { return objetos.has(k) ? { body: objetos.get(k) } : null; },
  };
  const env = { DB: base.DB, TELEGRAM_TOKEN: 'tg', META_TOKEN: 'EAAB', REDES_ACTIVAS: 'si', PLACAS, FB_PRUEBA_TARJETA: '2026-11-23..2026-11-27', ...extra };
  const redes = crearRedes({ ahora: () => AHORA, fetchFn: meta.fetchFn, clienteMeta: (e) => crearCliente({ token: e.META_TOKEN, fetchFn: meta.fetchFn, esperar: async () => {} }) });
  const nacional = (id, medios = 9) => {
    guardarNota(base.sqlite, { id, titulo: `Titular ${id}`, seccion: 'Política', motivo: 'nacional', medios: Array.from({ length: medios }, (_, i) => `M${i}`), creada: hace(30), foto: FOTO });
    objetos.set(claveR2DePlaca(nombreDePlaca({ id, titulo: `Titular ${id}`, bajada: 'La bajada.', enDosLineas: 'Qué pasó y qué sigue.', seccion: 'Política', foto: FOTO })), new Uint8Array([1]));
  };
  return { ...base, meta, env, redes, nacional };
}
const filasFb = (t) => t.sqlite.prepare("SELECT * FROM publicaciones WHERE red = 'facebook' ORDER BY id").all();

test('con la prueba prendida, el primer posteo nacional del día sale como tarjeta (POST /feed con link y sin la dirección en el mensaje), se anota con su marca y el espejo de Instagram sigue con imagen', async () => {
  const t = armar();
  t.nacional('aaa1111');
  const r = await t.redes.vuelta(t.env, { ahora: AHORA });
  assert.equal(r.facebook.ok, true, JSON.stringify(r));
  const feed = t.meta.pedidos.find((p) => p.camino === '1254237411116171/feed');
  assert.ok(feed, 'publicó un enlace');
  assert.match(feed.params.link, /\/nota\/titular-aaa1111-aaa1111\?.*utm_campaign=tarjeta/);
  assert.ok(!/https?:\/\//.test(feed.params.message));
  assert.equal(feed.token, 'TP', 'con el token de la página');
  assert.equal(t.meta.pedidos.some((p) => p.camino === '1254237411116171/photos'), false, 'no subió la foto');
  const [fila] = filasFb(t);
  assert.equal(fila.estado, 'ok'); assert.equal(fila.id_meta, 'fb_tarjeta'); assert.equal(fila.tipo, 'nacional');
  assert.ok(esTarjeta(fila)); assert.ok(fila.texto.endsWith(MARCA_TARJETA));
  assert.equal(fila.texto.split('\n')[0], 'Titular aaa1111', 'la primera línea sigue siendo el titular');
  assert.equal(r.instagram?.ok, true, 'el espejo de Instagram sale igual');
  assert.ok(t.meta.pedidos.some((p) => p.camino === 'ig1/media' && /\/placa\//.test(p.params.image_url ?? '')), 'con la placa, como siempre');
});

test('la segunda nacional del mismo día sale normal (foto + texto con enlace); con la prueba apagada o fuera de fecha, siempre normal', async () => {
  const t = armar();
  t.nacional('aaa1111'); t.nacional('bbb2222', 7);
  await t.redes.vuelta(t.env, { ahora: AHORA });
  const despues = new Date(AHORA.getTime() + 100 * 60_000);
  await t.redes.vuelta(t.env, { ahora: despues });
  const filas = filasFb(t);
  assert.equal(filas.length, 2);
  assert.ok(esTarjeta(filas[0])); assert.ok(!esTarjeta(filas[1]));
  assert.match(filas[1].texto, /utm_campaign=posteo/);
  assert.equal(t.meta.pedidos.filter((p) => p.camino === '1254237411116171/feed').length, 1);
  assert.equal(t.meta.pedidos.filter((p) => p.camino === '1254237411116171/photos').length, 1);

  for (const extra of [{ FB_PRUEBA_TARJETA: '' }, { FB_PRUEBA_TARJETA: '2026-11-01..2026-11-05' }]) {
    const u = armar(extra); u.nacional('ccc3333');
    await u.redes.vuelta(u.env, { ahora: AHORA });
    assert.ok(!esTarjeta(filasFb(u)[0]), JSON.stringify(extra));
    assert.equal(u.meta.pedidos.some((p) => p.camino === '1254237411116171/feed'), false);
  }
});

test('una nota de Balcarce no sale como tarjeta aunque la prueba esté prendida', async () => {
  const t = armar();
  guardarNota(t.sqlite, { id: 'loc1111', titulo: 'Titular loc1111', creada: hace(30), foto: FOTO });
  t.env.PLACAS.list = async () => ({ objects: [], truncated: false });
  t.env.POSTEOS_CON_PLACA = 'no';
  await t.redes.vuelta(t.env, { ahora: AHORA });
  const [fila] = filasFb(t);
  assert.equal(fila.tipo, 'local'); assert.ok(!esTarjeta(fila));
});

test('si Meta rechaza la tarjeta se anota el error (con su marca); a la segunda falla del día vuelve al posteo de siempre', async () => {
  const reglas = [[/^POST 1254237411116171\/feed$/, { status: 400, cuerpo: { error: { message: 'link inválido', code: 100 } } }], ...META];
  const t = armar({}, reglas);
  t.nacional('aaa1111'); t.nacional('bbb2222', 7);
  const uno = await t.redes.vuelta(t.env, { ahora: AHORA });
  assert.ok(uno.facebook.error, 'falló');
  const dos = await t.redes.vuelta(t.env, { ahora: new Date(AHORA.getTime() + 100 * 60_000) });
  assert.ok(dos.facebook.error, 'reintento como tarjeta');
  const tres = await t.redes.vuelta(t.env, { ahora: new Date(AHORA.getTime() + 200 * 60_000) });
  assert.equal(tres.facebook?.ok, true, JSON.stringify(tres));
  const filas = filasFb(t);
  assert.deepEqual(filas.map((f) => [esTarjeta(f), f.estado]), [[true, 'error'], [true, 'error'], [false, 'ok']]);
});

test('/salud dice si la prueba está prendida; el resumen del día marca la tarjeta', async () => {
  const t = armar();
  const salud = await (await t.redes.manejar(new Request('https://x/salud'), t.env)).json();
  assert.deepEqual(salud.pruebaTarjeta, { desde: '2026-11-23', hasta: '2026-11-27' });
  t.nacional('aaa1111');
  await t.redes.vuelta(t.env, { ahora: AHORA });
  const r = await t.redes.resumen(t.env, { ahora: AHORA });
  assert.ok(r.lineas.some((l) => /Facebook \(tarjeta de enlace\)/.test(l)), r.lineas.join('\n'));
});

// ---- la medición ----

const fila = (id, tarjeta, cuando = '2026-11-24T14:00:00Z', tipo = 'nacional') => ({ id_meta: id, nota_id: id, tipo, cuando, dia: '2026-11-24', texto: `T ${id}${tarjeta ? `\n${MARCA_TARJETA}` : ''}` });

test('comparar-tarjetas: separa tarjetas y normales nacionales, promedia y concluye sólo con datos de los dos lados', () => {
  const filas = [fila('t1', true), fila('n1', false), fila('l1', false, undefined, 'local'), fila('sin', false)];
  filas[3].id_meta = null;
  const { tarjetas, normales } = separar(filas);
  assert.deepEqual([tarjetas.length, normales.length], [1, 1]);
  const m = (tarjeta, alcance, clics) => ({ tarjeta, alcance, clics });
  const pocos = comparar([m(true, 100, 10), m(false, 50, 5)]);
  assert.equal(pocos.conclusion, 'sin-datos'); assert.equal(pocos.razonAlcance, 2);
  const cinco = (tarjeta, alcance, clics) => Array.from({ length: MIN_POSTEOS }, () => m(tarjeta, alcance, clics));
  assert.equal(comparar([...cinco(true, 120, 30), ...cinco(false, 100, 10)]).conclusion, 'tarjeta-mejor');
  assert.equal(comparar([...cinco(true, 80, 5), ...cinco(false, 100, 10)]).conclusion, 'tarjeta-peor');
  assert.equal(comparar([...cinco(true, 120, 5), ...cinco(false, 100, 10)]).conclusion, 'mixto');
  assert.match(textoInforme(comparar([...cinco(true, 120, 30), ...cinco(false, 100, 10)])), /La tarjeta rinde más/);
});

test('comparar-tarjetas: lee la salida de wrangler, pide las métricas con nombres alternativos y no mide lo que salió hace menos de 24 horas', async () => {
  const filas = filasDeD1(JSON.stringify([{ results: [fila('t1', true), fila('n1', false), fila('n2', false, '2026-11-25T11:00:00Z')] }]));
  assert.equal(filas.length, 3);
  const pedidos = [];
  const cliente = {
    pagina: async () => ({ tokenPagina: 'TP' }),
    pedir: async (camino, { params }) => {
      pedidos.push(`${camino}:${params.metric}`);
      if (params.metric === 'post_impressions_unique') throw new Error('métrica renombrada');
      return { data: [{ values: [{ value: params.metric === 'post_clicks' ? 7 : 90 }] }] };
    },
  };
  const inf = await compararTarjetas({ filas, cliente, ahora: new Date('2026-11-25T15:00:00Z') });
  assert.equal(inf.sinEdad, 1, 'n2 salió hace una hora');
  assert.deepEqual(inf.medidas.map((x) => [x.id, x.alcance, x.clics]), [['t1', 90, 7], ['n1', 90, 7]], 'cae al nombre alternativo');
  assert.ok(pedidos.includes('t1/insights:post_total_media_view_unique') && !pedidos.some((p) => p.startsWith('n2/')));
  assert.ok(inf.fallas.some((f) => /post_impressions_unique/.test(f)));
});

test('REGLAS.md y REDISENO-3-5.md documentan la prueba y cómo se mide', () => {
  const reglas = leer('./REGLAS.md');
  assert.match(reglas, /Prueba de tarjetas de enlace en Facebook/); assert.match(reglas, /FB_PRUEBA_TARJETA/); assert.match(reglas, /comparar-tarjetas\.mjs/);
  const diseno = leer('../../docs/3-0/REDISENO-3-5.md');
  assert.match(diseno, /## Prueba de tarjetas de enlace en Facebook/); assert.match(diseno, /comparar-tarjetas\.mjs/);
});
