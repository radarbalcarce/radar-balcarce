// Pruebas de lo más visto de YouTube (youtube-tendencias.mjs) y de su ruta GET /youtube-tendencias. Sin red: fetch falso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duracionEnSegundos, compactarVideos, youtubeMasVistos, ENDPOINT_DE_MAS_VISTOS } from './youtube-tendencias.mjs';
import { crearRedes, contrasenaDelWebhook } from './redes.mjs';
import { baseDePrueba } from './ayuda-pruebas.mjs';

const TG = 'token-del-bot-de-prueba';
const CRED = { YOUTUBE_CLIENT_ID: 'id-secreto', YOUTUBE_CLIENT_SECRET: 'sec-secreto', YOUTUBE_REFRESH_TOKEN: 'ref-secreto' };
const CUERPO = { items: [
  { id: 'AAA', snippet: { title: 'Golazo de Messi', channelTitle: 'Canal 1', categoryId: '17', publishedAt: '2026-12-11T10:00:00Z' }, statistics: { viewCount: '120000' }, contentDetails: { duration: 'PT45S' } },
  { id: 'BBB', snippet: { title: 'Entrevista larga', channelTitle: 'Canal 2', categoryId: '24', publishedAt: '2026-12-10T10:00:00Z' }, statistics: { viewCount: '5000' }, contentDetails: { duration: 'PT1H2M3S' } },
  { snippet: { title: 'sin id' } },
] };

/** fetch falso: el token en oauth2, los videos en googleapis. */
function falso({ videos = { ok: true, status: 200, cuerpo: CUERPO }, token = true } = {}) {
  const pedidos = [];
  const fetchFn = async (url, op = {}) => {
    pedidos.push({ url: String(url), op });
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) return token ? { ok: true, status: 200, json: async () => ({ access_token: 'AT' }) } : { ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) };
    return { ok: videos.ok, status: videos.status, json: async () => videos.cuerpo };
  };
  return { pedidos, fetchFn };
}

test('duracionEnSegundos entiende PT45S, PT1H2M3S y lo raro', () => {
  assert.equal(duracionEnSegundos('PT45S'), 45);
  assert.equal(duracionEnSegundos('PT1H2M3S'), 3723);
  assert.equal(duracionEnSegundos('PT3M'), 180);
  assert.equal(duracionEnSegundos(''), 0);
  assert.equal(duracionEnSegundos('xx'), 0);
});

test('compactarVideos: campos compactos, Shorts (<= 60 s) con su enlace, sin los que no traen id', () => {
  const v = compactarVideos(CUERPO);
  assert.equal(v.length, 2);
  assert.deepEqual(v[0], { id: 'AAA', titulo: 'Golazo de Messi', canal: 'Canal 1', categoria: '17', vistas: 120000, publicado: '2026-12-11T10:00:00Z', duracionSeg: 45, url: 'https://www.youtube.com/shorts/AAA' });
  assert.equal(v[1].url, 'https://www.youtube.com/watch?v=BBB');
  assert.deepEqual(compactarVideos(null), []);
});

test('youtubeMasVistos: pide el token y la lista con Bearer; nunca tira', async () => {
  const f = falso();
  const r = await youtubeMasVistos(CRED, { fetchFn: f.fetchFn });
  assert.equal(r.ok, true);
  assert.equal(r.videos.length, 2);
  assert.equal(f.pedidos[1].url, ENDPOINT_DE_MAS_VISTOS);
  assert.equal(f.pedidos[1].op.headers.authorization, 'Bearer AT');
  assert.deepEqual(await youtubeMasVistos({}, { fetchFn: f.fetchFn }), { ok: false, motivo: 'sin credenciales' });
  const sinToken = await youtubeMasVistos(CRED, { fetchFn: falso({ token: false }).fetchFn });
  assert.equal(sinToken.ok, false);
  assert.ok(!JSON.stringify(sinToken).includes('secreto'));
  assert.equal((await youtubeMasVistos(CRED, { fetchFn: falso({ videos: { ok: false, status: 403, cuerpo: {} } }).fetchFn })).ok, false);
  assert.equal((await youtubeMasVistos(CRED, { fetchFn: async () => { throw new Error('red caída'); } })).ok, false);
});

test('GET /youtube-tendencias: pide la contraseña; con ella devuelve los videos; sin credenciales {ok:false}', async () => {
  const b = baseDePrueba();
  const f = falso();
  const redes = crearRedes({ fetchFn: f.fetchFn });
  const clave = await contrasenaDelWebhook(TG);
  const pedir = (c, env) => redes.manejar(new Request('https://x.test/youtube-tendencias', { method: 'GET', headers: c ? { 'x-radar-contrasena': c } : {} }), env);
  const env = { DB: b.DB, sqlite: b.sqlite, TELEGRAM_TOKEN: TG, ...CRED };
  assert.equal((await pedir(null, env)).status, 403);
  assert.equal((await pedir('mala', env)).status, 403);
  assert.equal((await pedir(clave, { ...env, TELEGRAM_TOKEN: '' })).status, 503);
  const ok = await (await pedir(clave, env)).json();
  assert.equal(ok.ok, true);
  assert.equal(ok.videos[0].id, 'AAA');
  assert.ok(!JSON.stringify(ok).includes('secreto'));
  const sin = await (await pedir(clave, { DB: b.DB, sqlite: b.sqlite, TELEGRAM_TOKEN: TG })).json();
  assert.equal(sin.ok, false);
});
