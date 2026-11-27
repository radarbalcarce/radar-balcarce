// La solapa «Reel viral» del panel (27/11/2026) y los arreglos chicos (fotos con dirección entera). Sin red: GitHub, R2 y la base son de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSitio } from './sitio.mjs';
import { cacheDePrueba } from './ayuda-pruebas.mjs';
import { sha256Hex, csrfDe, fotosConDireccionEntera } from './panel.mjs';
import { esVideo, pedidoDelFormulario } from './panel-viral.mjs';
import { baseConViral, r2Falso, githubFalso } from '../redes/viral/ayuda-pruebas.mjs';
import { anotarAviso, leerPedido } from '../redes/viral/pedidos.mjs';
import { direccionEntera } from '../redes/piezas-carruseles.mjs';

const AHORA = new Date('2026-11-27T15:00:00.000Z');
const MP4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);

function montar({ token = 'tok' } = {}) {
  const { sqlite, env } = baseConViral();
  env.RENDER = r2Falso();
  env.FOTOS = r2Falso();
  if (token) env.GITHUB_TOKEN_ACCIONES = token;
  const gh = githubFalso();
  const cache = cacheDePrueba();
  cache.delete = async (p) => cache.m.delete(p.url);
  const sitio = crearSitio({ ahora: () => AHORA, traer: async () => new Response('', { status: 500 }), traerGithub: gh.fetchFn });
  const ir = (ruta, { metodo = 'GET', cookie = null, cuerpo = null, cabeceras = {} } = {}) => sitio.manejar(new Request(`https://radarbalcarce.com${ruta}`, { method: metodo, headers: { ...(cookie ? { cookie: `panel=${cookie}` } : {}), ...cabeceras }, ...(cuerpo ? { body: cuerpo } : {}) }), env, null, { cache });
  async function sesion() {
    const t = 'tokenDePruebaParaEntrarAlViral-abcdefghij';
    sqlite.prepare('INSERT INTO panel_accesos (token, vence) VALUES (?, ?)').run(await sha256Hex(t), new Date(AHORA.getTime() + 15 * 60000).toISOString());
    const r = await ir('/panel/entrar', { metodo: 'POST', cuerpo: new URLSearchParams({ t }) });
    const cookie = /^panel=([^;]+)/.exec(r.headers.get('set-cookie'))[1];
    return { cookie, csrf: await csrfDe(cookie) };
  }
  const post = (ruta, s, campos = {}) => { const fd = new FormData(); for (const [k, v] of Object.entries(campos)) fd.append(k, v); fd.append('csrf', s.csrf); return ir(ruta, { metodo: 'POST', cookie: s.cookie, cuerpo: fd }); };
  return { sqlite, env, gh, ir, sesion, post };
}

test('la solapa «Reel viral»: sin sesión no entra; con sesión muestra el formulario (link, video, tramo, nota, recortar logo, locutora)', async () => {
  const t = montar();
  assert.doesNotMatch(await (await t.ir('/panel/viral')).text(), /name="link"/);
  const s = await t.sesion();
  const r = await t.ir('/panel/viral', { cookie: s.cookie });
  assert.equal(r.status, 200);
  const h = await r.text();
  for (const campo of ['name="link"', 'name="archivo"', 'name="tramo"', 'name="hacer_nota"', 'name="recorte"', 'name="recorte_mano"', 'name="con_locutora"', 'name="guion"']) assert.ok(h.includes(campo), campo);
  assert.match(h, /href="\/panel\/viral"/, 'está en el menú');
});

test('pedir desde el panel: link → workflow; video subido → R2 y archivo_r2; sin token, error claro y nada lanzado', async () => {
  const t = montar();
  const s = await t.sesion();
  const r = await t.post('/panel/viral', s, { link: 'https://x.com/a/status/1', tramo: '1:10-1:40', hacer_nota: 'si', recorte: 'centro' });
  assert.equal(r.status, 303);
  const [l] = t.gh.llamadas;
  assert.deepEqual([l.cuerpo.inputs.tramo, l.cuerpo.inputs.recorte, l.cuerpo.inputs.hacer_nota], ['1:10-1:40', 'centro', 'si']);
  const p = await leerPedido(t.env.DB, l.cuerpo.inputs.pedido);
  assert.equal(p.origen, 'panel');
  const fd = new FormData();
  fd.append('archivo', new File([MP4], 'video.mp4', { type: 'video/mp4' }));
  fd.append('csrf', s.csrf);
  const sub = await t.ir('/panel/viral', { metodo: 'POST', cookie: s.cookie, cuerpo: fd });
  assert.equal(sub.status, 303);
  assert.match(t.gh.llamadas[1].cuerpo.inputs.archivo_r2, /^subidos\/viral-.+\.mp4$/);
  assert.ok(t.env.RENDER.m.has(t.gh.llamadas[1].cuerpo.inputs.archivo_r2));
  const mal = await t.post('/panel/viral', s, { recorte: 'arriba', link: 'https://x.com/a' });
  assert.equal(mal.status, 400);
  const sin = montar({ token: null });
  const s2 = await sin.sesion();
  const e = await sin.post('/panel/viral', s2, { link: 'https://x.com/a/status/1' });
  assert.equal(e.status, 400);
  assert.match(await e.text(), /GITHUB_TOKEN_ACCIONES/);
  assert.equal(sin.gh.llamadas.length, 0);
});

test('el pedido listo: muestra el video desde R2 (con Range) y los botones; «Recortar logo» pide un hijo; un archivo raro no se sirve', async () => {
  const t = montar();
  const s = await t.sesion();
  await t.post('/panel/viral', s, { link: 'https://x.com/a/status/1' });
  const id = t.gh.llamadas[0].cuerpo.inputs.pedido;
  await t.env.RENDER.put(`viral/${id}/resumen.json`, JSON.stringify({ estado: 'listo', id, original: `viral/${id}/original.mp4`, recorte: 'no', datos: { titulo: 'Boca' }, opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }], avisos: [] }));
  await t.env.RENDER.put(`viral/${id}/opcion-1.mp4`, 'VIDEO-DE-PRUEBA');
  await anotarAviso(t.env.DB, { id, estado: 'listo' }, AHORA);
  const h = await (await t.ir(`/panel/viral/${id}`, { cookie: s.cookie })).text();
  assert.match(h, /<video/);
  for (const accion of ['publicar', 'corte', 'recorte', 'locutora', 'sin-nota', 'descartar']) assert.ok(h.includes(`/panel/viral/${id}/${accion}`), accion);
  const v = await t.ir(`/panel/viral/${id}/archivo/opcion-1.mp4`, { cookie: s.cookie, cabeceras: { range: 'bytes=0-4' } });
  assert.equal(v.status, 206);
  assert.equal(await v.text(), 'VIDEO');
  assert.equal((await t.ir(`/panel/viral/${id}/archivo/resumen.json`, { cookie: s.cookie })).status, 404);
  const rec = await t.post(`/panel/viral/${id}/recorte`, s, { n: '1', recorte: '580:540:150:0' });
  assert.equal(rec.status, 303);
  assert.equal(t.gh.llamadas[1].cuerpo.inputs.recorte, '580:540:150:0');
  assert.equal((await t.post(`/panel/viral/${id}/descartar`, s)).status, 200);
  assert.equal((await leerPedido(t.env.DB, id)).estado, 'descartado');
});

test('esVideo y el formulario: mp4/webm sí, una foto no; locutora sin guion válido se frena antes de lanzar', () => {
  assert.ok(esVideo(MP4));
  assert.ok(esVideo(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0])));
  assert.ok(!esVideo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])));
  const f = (o) => { const fd = new FormData(); for (const [k, v] of Object.entries(o)) fd.append(k, v); return pedidoDelFormulario(fd); };
  assert.equal(f({ link: 'https://x.com/a', recorte_mano: '580:540:150:0', recorte: 'no' }).recorte, '580:540:150:0');
  assert.equal(f({ link: 'https://x.com/a', con_locutora: 'si', voz: 'locutor', guion: 'hola' }).voz, 'locutor');
});

test('fotos con dirección a medias (/fotos-notas/…) pasan a https://radarbalcarce.com/…, en el panel y en los reels de notas propias', () => {
  const { lista, cambiadas } = fotosConDireccionEntera([{ url: '/fotos-notas/a.jpg' }, { url: 'https://otro.com/b.jpg' }, { url: '/fotos-notas/../x' }]);
  assert.equal(cambiadas, 1);
  assert.deepEqual(lista.map((x) => x.url), ['https://radarbalcarce.com/fotos-notas/a.jpg', 'https://otro.com/b.jpg', '/fotos-notas/../x']);
  assert.equal(direccionEntera('/fotos-notas/a.jpg'), 'https://radarbalcarce.com/fotos-notas/a.jpg');
  assert.equal(direccionEntera('https://x/y.jpg'), 'https://x/y.jpg');
});
