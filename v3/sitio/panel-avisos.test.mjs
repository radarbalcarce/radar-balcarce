// La pestaña «Avisos» del panel (10/12/2026): lista, formulario, imagen a R2, prender y apagar. Sin red: la base y R2 son de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSitio } from './sitio.mjs';
import { cacheDePrueba } from './ayuda-pruebas.mjs';
import { sha256Hex, csrfDe } from './panel.mjs';
import { estadoDelAviso, avisoDelFormulario } from './panel-avisos.mjs';
import { baseConViral, r2Falso } from '../redes/viral/ayuda-pruebas.mjs';

const AHORA = new Date('2026-12-10T15:00:00.000Z');
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function montar() {
  const { sqlite, env } = baseConViral();
  env.FOTOS = r2Falso();
  const cache = cacheDePrueba();
  cache.delete = async (p) => cache.m.delete(p.url);
  const sitio = crearSitio({ ahora: () => AHORA, traer: async () => new Response('', { status: 500 }) });
  const ir = (ruta, { metodo = 'GET', cookie = null, cuerpo = null } = {}) => sitio.manejar(new Request(`https://radarbalcarce.com${ruta}`, { method: metodo, headers: cookie ? { cookie: `panel=${cookie}` } : {}, ...(cuerpo ? { body: cuerpo } : {}) }), env, null, { cache });
  async function sesion() {
    const t = 'tokenDePruebaParaEntrarAAvisos-abcdefghijk';
    sqlite.prepare('INSERT INTO panel_accesos (token, vence) VALUES (?, ?)').run(await sha256Hex(t), new Date(AHORA.getTime() + 15 * 60000).toISOString());
    const r = await ir('/panel/entrar', { metodo: 'POST', cuerpo: new URLSearchParams({ t }) });
    const cookie = /^panel=([^;]+)/.exec(r.headers.get('set-cookie'))[1];
    return { cookie, csrf: await csrfDe(cookie) };
  }
  const post = (ruta, s, campos = {}, conCsrf = true) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(campos)) for (const x of [].concat(v)) fd.append(k, x);
    if (conCsrf) fd.append('csrf', s.csrf);
    return ir(ruta, { metodo: 'POST', cookie: s.cookie, cuerpo: fd });
  };
  return { sqlite, env, ir, sesion, post };
}

test('Avisos: sin sesión no entra; con sesión muestra el formulario, las medidas y la nota del clima; está en el menú', async () => {
  const t = montar();
  assert.doesNotMatch(await (await t.ir('/panel/avisos')).text(), /name="comercio"/);
  const s = await t.sesion();
  const h = await (await t.ir('/panel/avisos', { cookie: s.cookie })).text();
  assert.match(h, /name="comercio"/);
  assert.match(h, /1200 × 300/);
  assert.match(h, /600 × 500/);
  assert.match(h, /un auspiciante por día/);
  assert.match(h, /href="\/panel\/avisos"/);
});

test('Avisos: guardar sin la clave del formulario (csrf) no guarda nada', async () => {
  const t = montar();
  const s = await t.sesion();
  const r = await t.post('/panel/avisos', s, { comercio: 'Sweet Candy Bar', texto: 'Tortas', plan: '5000', accion: 'guardar' }, false);
  assert.equal(r.status, 403);
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) n FROM avisos').get().n, 0);
});

test('Avisos: guarda un aviso con los lugares del plan, lo lista, lo apaga y lo prende', async () => {
  const t = montar();
  const s = await t.sesion();
  const r = await t.post('/panel/avisos', s, { comercio: 'Sweet Candy Bar', texto: 'Tortas y mesas dulces', enlace: 'https://www.instagram.com/_sweet.candy.bar', plan: '10000', desde: '2026-12-01', hasta: '2026-12-31', accion: 'guardar' });
  assert.equal(r.status, 303);
  const f = t.sqlite.prepare('SELECT * FROM avisos').get();
  assert.equal(f.id, 'sweet-candy-bar');
  assert.deepEqual(JSON.parse(f.lugares), ['postales', 'pie']);
  assert.equal(f.activo, 1);
  const h = await (await t.ir('/panel/avisos', { cookie: s.cookie })).text();
  assert.match(h, /Sweet Candy Bar/);
  assert.match(h, /Activo/);
  await t.post('/panel/avisos/sweet-candy-bar/apagar', s);
  assert.equal(t.sqlite.prepare('SELECT activo FROM avisos').get().activo, 0);
  assert.match(await (await t.ir('/panel/avisos', { cookie: s.cookie })).text(), /Apagado/);
  await t.post('/panel/avisos/sweet-candy-bar/prender', s);
  assert.equal(t.sqlite.prepare('SELECT activo FROM avisos').get().activo, 1);
});

test('Avisos: los lugares tildados mandan sobre el plan, y «clima» se puede cargar', async () => {
  const t = montar();
  const s = await t.sesion();
  await t.post('/panel/avisos', s, { comercio: 'Óptica Sol', texto: 'El clima de hoy', plan: 'libre', lugares: ['clima'], accion: 'guardar' });
  assert.deepEqual(JSON.parse(t.sqlite.prepare('SELECT lugares FROM avisos').get().lugares), ['clima']);
});

test('Avisos: enlace sin https, texto largo o sin texto ni imagen se rechazan y no se guarda nada', async () => {
  const t = montar();
  const s = await t.sesion();
  for (const campos of [{ comercio: 'A', texto: 'x', enlace: 'http://a.com', plan: '5000' }, { comercio: 'A', texto: 'x'.repeat(121), plan: '5000' }, { comercio: 'A', plan: '5000' }, { texto: 'x', plan: '5000' }]) {
    const r = await t.post('/panel/avisos', s, { ...campos, accion: 'guardar' });
    assert.equal(r.status, 400);
  }
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) n FROM avisos').get().n, 0);
});

test('Avisos: «Ver cómo queda» muestra la vista previa y no guarda', async () => {
  const t = montar();
  const s = await t.sesion();
  const r = await t.post('/panel/avisos', s, { comercio: 'Panadería Luz', texto: 'Pan caliente', plan: '5000', accion: 'vista' });
  const h = await r.text();
  assert.match(h, /Así queda/);
  assert.match(h, /Panadería Luz/);
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) n FROM avisos').get().n, 0);
});

test('Avisos: la imagen se guarda en R2 como /fotos-notas/aviso-… y queda en el aviso; un archivo que no es imagen se rechaza', async () => {
  const t = montar();
  const s = await t.sesion();
  const ok = await t.post('/panel/avisos', s, { comercio: 'Ferretería Sur', plan: '50000', accion: 'guardar', imagen: new File([PNG], 'a.png', { type: 'image/png' }) });
  assert.equal(ok.status, 303);
  const img = t.sqlite.prepare('SELECT imagen FROM avisos').get().imagen;
  assert.match(img, /^\/fotos-notas\/aviso-ferreteria-sur-[a-z0-9]+\.png$/);
  assert.ok(await t.env.FOTOS.get(img.slice(1)), 'la imagen quedó en R2');
  const mal = await t.post('/panel/avisos', s, { comercio: 'Otro', plan: '5000', accion: 'guardar', imagen: new File([new Uint8Array([1, 2, 3, 4])], 'a.png', { type: 'image/png' }) });
  assert.equal(mal.status, 400);
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) n FROM avisos').get().n, 1);
  // Volver a guardar sin imagen nueva conserva la anterior.
  await t.post('/panel/avisos', s, { comercio: 'Ferretería Sur', texto: 'Herramientas', plan: '50000', accion: 'guardar' });
  assert.equal(t.sqlite.prepare('SELECT imagen FROM avisos').get().imagen, img);
});

test('Avisos: el estado (activo, programado, vencido, apagado) y el armado desde el formulario', () => {
  assert.equal(estadoDelAviso({ activo: 1, desde: '', hasta: '' }, '2026-12-10'), 'activo');
  assert.equal(estadoDelAviso({ activo: 1, desde: '2026-12-20', hasta: '' }, '2026-12-10'), 'programado');
  assert.equal(estadoDelAviso({ activo: 1, desde: '', hasta: '2026-12-01' }, '2026-12-10'), 'vencido');
  assert.equal(estadoDelAviso({ activo: 0, desde: '', hasta: '' }, '2026-12-10'), 'apagado');
  const fd = new FormData();
  fd.set('comercio', 'Ñandú Café'); fd.set('texto', 'Café'); fd.append('lugares', 'pie'); fd.append('lugares', 'inventado');
  const { aviso } = avisoDelFormulario(fd);
  assert.equal(aviso.id, 'nandu-cafe');
  assert.deepEqual(aviso.lugares, ['pie']);
});
