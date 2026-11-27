// Reintento de la subida de video a Instagram (redes/meta.mjs, publicarVideoEnInstagram; REGLAS.md de v3/redes, Instagram).
// Meta a veces contesta «La subida del video falló (400) Request processing failed» y el mismo archivo pasa en otro intento (27/11).
// Sin red y sin dormir: el fetch es de mentira y la espera se inyecta.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCliente, ErrorMeta, esErrorPasajeroDeMeta, ESPERAS_REINTENTO_VIDEO } from '../../redes/meta.mjs';

const respuesta = (status, cuerpo) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo });

/** Un Meta de mentira: `subidas` es la lista de respuestas de la subida, en orden (un Error = falla de red). */
function metaDeMentira({ subidas = [], creaciones = [] } = {}) {
  const log = { contenedores: 0, subidas: 0, publicados: [], esperas: [] };
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes('/1?')) return respuesta(200, { name: 'Radar', access_token: 'TP', instagram_business_account: { id: 'IG' } });
    if (u.endsWith('/IG/media')) {
      const r = creaciones[log.contenedores];
      log.contenedores += 1;
      if (r) return r;
      return respuesta(200, { id: `C${log.contenedores}`, uri: `https://subida.example/C${log.contenedores}` });
    }
    if (u.startsWith('https://subida.example/')) {
      const r = subidas[log.subidas];
      log.subidas += 1;
      if (r instanceof Error) throw r;
      return r ?? respuesta(200, { success: true });
    }
    if (u.includes('fields=status_code')) return respuesta(200, { status_code: 'FINISHED' });
    if (u.endsWith('/IG/media_publish')) { log.publicados.push(u); return respuesta(200, { id: 'IGPUB' }); }
    throw new Error(`pedido inesperado: ${u}`);
  };
  const cliente = crearCliente({ token: 'TOKEN-SECRETO', paginaId: '1', fetchFn, esperar: async (ms) => { log.esperas.push(ms); } });
  return { cliente, log };
}

const fallo400 = () => respuesta(400, { debug_info: { message: 'Request processing failed' } });

test('un 400 «Request processing failed» en la subida se reintenta con un contenedor nuevo y el reel sale', async () => {
  const { cliente, log } = metaDeMentira({ subidas: [fallo400()] });
  const r = await cliente.publicarVideoEnInstagram({ video: Buffer.from('mp4'), tipo: 'REELS', pie: 'x' });
  assert.equal(r.id, 'IGPUB');
  assert.equal(log.contenedores, 2, 'un contenedor nuevo por intento');
  assert.equal(log.subidas, 2);
  assert.deepEqual(log.esperas.filter((ms) => ms >= 5000), [5000]);
});

test('la historia también se reintenta (mismo lugar) y la espera crece: 5 s y 15 s', async () => {
  const { cliente, log } = metaDeMentira({ subidas: [respuesta(503, {}), new Error('socket hang up')] });
  const r = await cliente.publicarVideoEnInstagram({ video: Buffer.from('mp4'), tipo: 'STORIES' });
  assert.equal(r.id, 'IGPUB');
  assert.equal(log.contenedores, 3);
  assert.deepEqual(log.esperas.filter((ms) => ms >= 5000), ESPERAS_REINTENTO_VIDEO);
});

test('después de 3 intentos fallidos se rinde con el error de Meta y no publica', async () => {
  const { cliente, log } = metaDeMentira({ subidas: [fallo400(), fallo400(), fallo400()] });
  await assert.rejects(
    () => cliente.publicarVideoEnInstagram({ video: Buffer.from('mp4'), tipo: 'REELS', pie: 'x' }),
    /La subida del video falló \(400\) Request processing failed/,
  );
  assert.equal(log.contenedores, 3);
  assert.equal(log.publicados.length, 0);
});

test('un 5xx al crear el contenedor también se reintenta', async () => {
  const { cliente, log } = metaDeMentira({ creaciones: [respuesta(500, { error: { message: 'An unexpected error has occurred', code: 2 } })] });
  const r = await cliente.publicarVideoEnInstagram({ video: Buffer.from('mp4'), tipo: 'REELS' });
  assert.equal(r.id, 'IGPUB');
  assert.equal(log.contenedores, 2);
});

test('token, permiso o formato no se reintentan', async () => {
  for (const error of [
    { message: 'Error validating access token', code: 190 },
    { message: 'Permission denied', code: 10 },
    { message: 'Requires permission', code: 200 },
    { message: 'Invalid parameter', code: 100 },
  ]) {
    const { cliente, log } = metaDeMentira({ creaciones: [respuesta(400, { error })] });
    await assert.rejects(() => cliente.publicarVideoEnInstagram({ video: Buffer.from('mp4'), tipo: 'REELS' }), ErrorMeta);
    assert.equal(log.contenedores, 1, `código ${error.code}: un solo intento`);
    assert.equal(log.esperas.filter((ms) => ms >= 5000).length, 0);
  }
});

test('esErrorPasajeroDeMeta: qué vale otro intento', () => {
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('red')), true);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 400 })), true);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 502 })), true);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 400, codigo: 1 })), true);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 400, codigo: 190 })), false);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 403, codigo: 10 })), false);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 400, codigo: 200 })), false);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 400, codigo: 100 })), false);
  assert.equal(esErrorPasajeroDeMeta(new ErrorMeta('x', { http: 404 })), false);
  assert.equal(esErrorPasajeroDeMeta(new Error('otro')), false);
});
