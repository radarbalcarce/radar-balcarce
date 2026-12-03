// Pruebas de YouTube directo (youtube.mjs, youtube-autorizar.mjs y la integración en publicarPorBuffer). Sin red: el fetch se inyecta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hayCredencialesDeYoutube, tituloDeShort, descripcionDeShort, refrescarToken, subirShort, crearClienteDeYoutube, errorDeLaApi, ErrorDeYoutube, SUBIDAS_POR_DIA_DE_LA_API, normalizarProgramacion, horaDeBalcarce,
} from './youtube.mjs';
import { parDePkce, direccionDeAutorizacion, canjearCodigo, PERMISOS } from './youtube-autorizar.mjs';
import { publicarPorBuffer } from './piezas/publicar.mjs';
import crypto from 'node:crypto';

const ENV = { YOUTUBE_CLIENT_ID: 'id-cliente', YOUTUBE_CLIENT_SECRET: 'secreto-cliente', YOUTUBE_REFRESH_TOKEN: 'refresh-largo' };
const MP4 = Buffer.from('mp4-de-mentira');

const json = (cuerpo, estado = 200, cabeceras = {}) => ({ ok: estado < 300, status: estado, headers: { get: (k) => cabeceras[k.toLowerCase()] ?? null }, json: async () => cuerpo });

/** Un fetch falso que contesta como YouTube. `privacidad` es lo que devuelve la subida; `fallo` pisa una etapa. */
function youtubeFalso({ privacidad = 'public', falloToken = null, falloInicio = null, falloSubida = null } = {}) {
  const pedidos = [];
  const fetchFn = async (url, opciones = {}) => {
    pedidos.push({ url: String(url), ...opciones });
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) return falloToken ?? json({ access_token: 'acceso-corto', expires_in: 3600 });
    if (String(url).startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) return falloInicio ?? json({}, 200, { location: 'https://upload.youtube.test/sesion-1' });
    if (String(url) === 'https://upload.youtube.test/sesion-1') return falloSubida ?? json({ id: 'abc123', status: { privacyStatus: privacidad } });
    throw new Error(`pedido inesperado: ${url}`);
  };
  return { fetchFn, pedidos };
}

test('YouTube directo: los tres secretos o nada', () => {
  assert.equal(hayCredencialesDeYoutube(ENV), true);
  assert.equal(hayCredencialesDeYoutube({ ...ENV, YOUTUBE_REFRESH_TOKEN: ' ' }), false);
  assert.equal(hayCredencialesDeYoutube({}), false);
  assert.throws(() => crearClienteDeYoutube({ env: { YOUTUBE_CLIENT_ID: 'x' } }), (e) => e.codigo === 'sin-credenciales');
  assert.equal(SUBIDAS_POR_DIA_DE_LA_API, 100);
});

test('YouTube directo: el título entra en 100 caracteres y la descripción lleva #Shorts una sola vez', () => {
  assert.ok(tituloDeShort('a '.repeat(80)).length <= 100);
  assert.equal(tituloDeShort('<b>Hola</b>  mundo'), 'bHola/b mundo');
  assert.equal(tituloDeShort(''), 'Radar Balcarce');
  assert.equal(descripcionDeShort('Texto\n\n#Balcarce'), 'Texto\n\n#Balcarce\n\n#Shorts');
  assert.equal(descripcionDeShort('Ya dice #Shorts acá'), 'Ya dice acá\n\n#Shorts');
  assert.equal(descripcionDeShort(''), '#Shorts');
  assert.ok(descripcionDeShort('x'.repeat(6000)).length <= 5000);
});

test('YouTube directo: sube el video (token, subida resumable, PUT) y devuelve id y dirección', async () => {
  const { fetchFn, pedidos } = youtubeFalso();
  const r = await crearClienteDeYoutube({ env: ENV, fetchFn }).publicarShort({ mp4: MP4, titulo: 'El repaso de la mañana', descripcion: 'Lo de hoy\n\nVoz generada con inteligencia artificial.' });
  assert.deepEqual(r, { id: 'abc123', url: 'https://www.youtube.com/shorts/abc123', privacidad: 'public' });
  assert.equal(pedidos.length, 3);
  assert.match(pedidos[0].body, /grant_type=refresh_token/);
  assert.match(pedidos[0].body, /refresh_token=refresh-largo/);
  assert.match(pedidos[1].url, /uploadType=resumable&part=snippet,status/);
  assert.equal(pedidos[1].headers.authorization, 'Bearer acceso-corto');
  assert.equal(pedidos[1].headers['x-upload-content-length'], String(MP4.length));
  const cuerpo = JSON.parse(pedidos[1].body);
  assert.equal(cuerpo.snippet.title, 'El repaso de la mañana');
  assert.match(cuerpo.snippet.description, /#Shorts$/);
  assert.equal(cuerpo.status.privacyStatus, 'public');
  assert.equal(cuerpo.status.selfDeclaredMadeForKids, false);
  assert.equal(pedidos[2].method, 'PUT');
  assert.equal(pedidos[2].body, MP4);
});

test('YouTube directo: si el video quedó privado, lo avisa', async () => {
  const { fetchFn } = youtubeFalso({ privacidad: 'private' });
  const r = await crearClienteDeYoutube({ env: ENV, fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' });
  assert.equal(r.privacidad, 'private');
  assert.match(r.aviso, /private/);
  assert.match(r.aviso, /youtube\.com\/shorts\/abc123/);
});

test('YouTube directo: errores claros (token vencido, cuota, límite de subidas, rechazo) y sin secretos', async () => {
  const vencido = youtubeFalso({ falloToken: json({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400) });
  await assert.rejects(() => refrescarToken({ clientId: 'a', clientSecret: 'b', refreshToken: 'c', fetchFn: vencido.fetchFn }), (e) => e instanceof ErrorDeYoutube && e.codigo === 'token-vencido' && /invalid_grant/.test(e.message));
  const cuota = youtubeFalso({ falloInicio: json({ error: { code: 403, message: 'cuota', errors: [{ reason: 'quotaExceeded' }] } }, 403) });
  await assert.rejects(() => crearClienteDeYoutube({ env: ENV, fetchFn: cuota.fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' }), (e) => e.codigo === 'cuota' && /cuota/.test(e.message));
  const limite = youtubeFalso({ falloSubida: json({ error: { code: 400, message: 'limite', errors: [{ reason: 'uploadLimitExceeded' }] } }, 400) });
  await assert.rejects(() => crearClienteDeYoutube({ env: ENV, fetchFn: limite.fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' }), (e) => e.codigo === 'limite-de-subidas');
  const rechazo = youtubeFalso({ falloInicio: json({ error: { code: 400, message: `mala descripción con ${ENV.YOUTUBE_CLIENT_SECRET}`, errors: [{ reason: 'invalidDescription' }] } }, 400) });
  await assert.rejects(() => crearClienteDeYoutube({ env: ENV, fetchFn: rechazo.fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' }), (e) => e.codigo === 'rechazado' && !e.message.includes(ENV.YOUTUBE_CLIENT_SECRET) && /\[secreto\]/.test(e.message));
  assert.equal(errorDeLaApi(401, null).codigo, 'token-vencido');
  const sinLugar = youtubeFalso({ falloInicio: json({}, 200, {}) });
  await assert.rejects(() => subirShort({ accessToken: 'a', mp4: MP4, titulo: 'T', descripcion: 'D', fetchFn: sinLugar.fetchFn }), /Location/);
  await assert.rejects(() => subirShort({ accessToken: 'a', mp4: Buffer.alloc(0), titulo: 'T', descripcion: 'D', fetchFn: sinLugar.fetchFn }), /vacío/);
  const caido = async () => { throw new Error('ECONNRESET'); };
  await assert.rejects(() => crearClienteDeYoutube({ env: ENV, fetchFn: caido }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' }), (e) => e.codigo === 'red');
});

test('youtube-autorizar: PKCE correcto, dirección con los dos permisos y canje del código', async () => {
  const { verificador, desafio } = parDePkce(Buffer.alloc(48, 7));
  assert.equal(desafio, crypto.createHash('sha256').update(verificador).digest('base64url'));
  const u = new URL(direccionDeAutorizacion({ clientId: 'cid', redirectUri: 'http://127.0.0.1:5555', desafio, estado: 'st' }));
  assert.equal(u.searchParams.get('scope'), PERMISOS.join(' '));
  assert.match(u.searchParams.get('scope'), /youtube\.upload/);
  assert.match(u.searchParams.get('scope'), /youtube\.readonly/);
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('access_type'), 'offline');
  assert.equal(u.searchParams.get('prompt'), 'consent');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://127.0.0.1:5555');
  const bien = await canjearCodigo({ clientId: 'a', clientSecret: 'b', codigo: 'c', verificador, redirectUri: 'http://127.0.0.1:5555', fetchFn: async (_u, o) => { assert.match(o.body, /code_verifier=/); return json({ refresh_token: 'RT', access_token: 'AT' }); } });
  assert.equal(bien, 'RT');
  await assert.rejects(() => canjearCodigo({ clientId: 'a', clientSecret: 'b', codigo: 'c', verificador, redirectUri: 'x', fetchFn: async () => json({ access_token: 'AT' }) }), /refresh token/);
  await assert.rejects(() => canjearCodigo({ clientId: 'a', clientSecret: 'b', codigo: 'c', verificador, redirectUri: 'x', fetchFn: async () => json({ error: 'invalid_client' }, 401) }), /invalid_client/);
});

// ------------------------------------------------------------------ la integración con el resto de los canales

const item = { id: 'noticia1', nombre: 'El repaso', arma: 'repaso', hashtag: 'Noticias', datos: { notas: [] }, buffer: ['tiktok', 'youtube', 'twitter'] };
const pieza = { guion: 'Hola.' };
function buffer(pedidos) { return async (o) => { pedidos.push(o.redes[0]); return { [o.redes[0]]: { ok: true, id: `b_${o.redes[0]}` } }; }; }

test('Integración: con YouTube directo, YouTube no pasa por Buffer y TikTok y X salen igual', async () => {
  const pedidos = [];
  const directos = [];
  const r = await publicarPorBuffer({
    pieza, item, mp4: MP4, huella: 'h', subirVideo: async () => 'https://publico/v.mp4', publicarEnBuffer: buffer(pedidos),
    publicarEnYoutube: async (o) => { directos.push(o); return { id: 'yt1', url: 'https://www.youtube.com/shorts/yt1', privacidad: 'public' }; },
  });
  assert.deepEqual(r.map((a) => `${a.red}/${a.estado}`), ['tiktok/ok', 'youtube/ok', 'twitter/ok']);
  assert.deepEqual(pedidos, ['tiktok', 'twitter']);
  assert.equal(r[1].via, 'youtube-directo');
  assert.equal(r[1].id, 'yt1');
  assert.equal(r[1].url, 'https://www.youtube.com/shorts/yt1');
  assert.equal(directos[0].titulo, 'El repaso');
  assert.equal(directos[0].mp4, MP4);
  assert.match(directos[0].descripcion, /radarbalcarce\.com/);
});

test('Integración: si YouTube directo falla (cuota o token), cae a Buffer y deja el fallo visible', async () => {
  const pedidos = [];
  const r = await publicarPorBuffer({
    pieza, item, mp4: MP4, huella: 'h', subirVideo: async () => 'https://publico/v.mp4', publicarEnBuffer: buffer(pedidos),
    publicarEnYoutube: async () => { throw new ErrorDeYoutube('cuota', 'YouTube: se acabó la cuota de subidas de hoy'); },
  });
  assert.deepEqual(r.map((a) => `${a.red}/${a.estado}`), ['tiktok/ok', 'youtube/ok', 'twitter/ok']);
  assert.deepEqual(pedidos, ['tiktok', 'youtube', 'twitter']);
  assert.match(r[1].falloDirecto, /cuota/);
  assert.match(r[1].aviso, /salió por Buffer/);
  assert.equal(r[1].via, undefined);
  assert.equal(r[0].aviso, undefined);
});

test('Integración: si falla el directo y Buffer también, el error dice las dos cosas; sin Buffer, sólo YouTube se intenta', async () => {
  const r = await publicarPorBuffer({
    pieza, item, mp4: MP4, huella: 'h', subirVideo: async () => 'https://publico/v.mp4',
    publicarEnBuffer: async (o) => ({ [o.redes[0]]: { ok: false, motivo: 'Buffer dijo que no' } }),
    publicarEnYoutube: async () => { throw new Error('token vencido'); },
  });
  assert.match(r[1].error, /Buffer dijo que no · YouTube directo también falló: token vencido/);
  const solo = await publicarPorBuffer({
    pieza, item: { ...item, buffer: ['youtube'] }, mp4: MP4, huella: 'h', subirVideo: async () => { throw new Error('no debería subir'); }, publicarEnBuffer: null,
    publicarEnYoutube: async () => ({ id: 'yt2', url: 'https://www.youtube.com/shorts/yt2', privacidad: 'private', aviso: 'quedó private' }),
  });
  assert.deepEqual(solo.map((a) => `${a.red}/${a.estado}`), ['youtube/ok']);
  assert.equal(solo[0].aviso, 'quedó private');
  const sinNada = await publicarPorBuffer({ pieza, item: { ...item, buffer: ['youtube'] }, mp4: MP4, huella: 'h', publicarEnBuffer: null, publicarEnYoutube: async () => { throw new Error('boom'); } });
  assert.equal(sinNada[0].estado, 'error');
  assert.match(sinNada[0].error, /sin BUFFER_API_KEY.*boom/);
});

test('Integración: un video de más de 180 s no va a YouTube directo (queda «omitida»)', async () => {
  let llamado = false;
  const r = await publicarPorBuffer({ pieza, item, mp4: MP4, huella: 'h', duracion: 195, subirVideo: async () => 'u', publicarEnBuffer: buffer([]), publicarEnYoutube: async () => { llamado = true; return { id: 'x' }; } });
  assert.equal(llamado, false);
  assert.deepEqual(r.map((a) => `${a.red}/${a.estado}`), ['youtube/omitida', 'tiktok/ok', 'twitter/ok']);
});

// ------------------------------------------------------------------ programación nativa (3/12/2026)

const AHORA = new Date('2026-12-03T15:00:00Z');

test('Programado: normalizarProgramacion devuelve ISO UTC y rechaza lo inválido, sin zona o pasado', () => {
  assert.equal(normalizarProgramacion(undefined, AHORA), null);
  assert.equal(normalizarProgramacion('', AHORA), null);
  assert.equal(normalizarProgramacion('2026-12-05T10:00:00-03:00', AHORA), '2026-12-05T13:00:00.000Z');
  assert.equal(normalizarProgramacion('2026-12-05T13:00:00Z', AHORA), '2026-12-05T13:00:00.000Z');
  assert.throws(() => normalizarProgramacion('mañana a las 10', AHORA), /no es una fecha válida/);
  assert.throws(() => normalizarProgramacion('2026-12-05T10:00:00', AHORA), /con zona/);
  assert.throws(() => normalizarProgramacion('2026-12-02T10:00:00-03:00', AHORA), /ya pasó/);
  assert.throws(() => normalizarProgramacion('2026-12-03T12:00:00-03:00', AHORA), /ya pasó/); // justo ahora
  assert.equal(horaDeBalcarce('2026-12-05T13:00:00.000Z'), '05/12/2026 10:00');
});

test('Programado: la subida directa manda privacyStatus private y publishAt, y no avisa «privado» como problema', async () => {
  const { fetchFn, pedidos } = youtubeFalso({ privacidad: 'private' });
  const r = await crearClienteDeYoutube({ env: ENV, fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D', programado: '2026-12-05T13:00:00.000Z' });
  const cuerpo = JSON.parse(pedidos[1].body);
  assert.equal(cuerpo.status.privacyStatus, 'private');
  assert.equal(cuerpo.status.publishAt, '2026-12-05T13:00:00.000Z');
  assert.equal(r.programado, '2026-12-05T13:00:00.000Z');
  assert.match(r.aviso, /^programado para 05\/12\/2026 10:00/);
  assert.doesNotMatch(r.aviso, /no público/);
  // sin programar, nada cambia: público y sin publishAt
  const normal = youtubeFalso();
  await crearClienteDeYoutube({ env: ENV, fetchFn: normal.fetchFn }).publicarShort({ mp4: MP4, titulo: 'T', descripcion: 'D' });
  const c2 = JSON.parse(normal.pedidos[1].body);
  assert.equal(c2.status.privacyStatus, 'public');
  assert.equal('publishAt' in c2.status, false);
});

test('Programado: si la subida directa falla NO cae a Buffer (queda en error con el motivo); sin YouTube directo tampoco', async () => {
  const pedidos = [];
  const prog = '2026-12-05T13:00:00.000Z';
  const r = await publicarPorBuffer({
    pieza, item: { ...item, buffer: ['youtube'] }, mp4: MP4, huella: 'h', subirVideo: async () => 'https://publico/v.mp4', publicarEnBuffer: buffer(pedidos), youtubeProgramado: prog,
    publicarEnYoutube: async () => { throw new ErrorDeYoutube('cuota', 'YouTube: se acabó la cuota'); },
  });
  assert.equal(r[0].estado, 'error');
  assert.match(r[0].error, /cuota/);
  assert.match(r[0].error, /no se cae a Buffer/);
  assert.deepEqual(pedidos, []);
  const sin = await publicarPorBuffer({ pieza, item: { ...item, buffer: ['youtube'] }, mp4: MP4, huella: 'h', subirVideo: async () => 'u', publicarEnBuffer: buffer(pedidos), publicarEnYoutube: null, youtubeProgramado: prog });
  assert.equal(sin[0].estado, 'error');
  assert.deepEqual(pedidos, []);
  // y cuando sale bien, le pasa la fecha al cliente directo y la anota
  const pasadas = [];
  const ok = await publicarPorBuffer({ pieza, item: { ...item, buffer: ['youtube'] }, mp4: MP4, huella: 'h', subirVideo: async () => 'u', publicarEnBuffer: buffer(pedidos), youtubeProgramado: prog, publicarEnYoutube: async (o) => { pasadas.push(o); return { id: 'yt9', url: 'https://www.youtube.com/shorts/yt9' }; } });
  assert.equal(ok[0].estado, 'ok');
  assert.equal(ok[0].programado, prog);
  assert.equal(pasadas[0].programado, prog);
});
