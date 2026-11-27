// El enlace privado de un borrador (21/11/2026): /borrador/<id>/<código>. La nota con su formato real, invisible para todo lo demás (portada, secciones, mapa, feed, buscador, redes, Google),
// con un código largo imposible de adivinar; y publicarla con el botón del panel, sin recargarla. Sin red, sin voz y sin IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearSitio } from './sitio.mjs';
import { baseDePrueba, cacheDePrueba } from './ayuda-pruebas.mjs';
import { sha256Hex, csrfDe } from './panel.mjs';
import { sqlDeNota } from '../nucleo/notas-manuales/cargar.mjs';
import { notasPropiasParaRedes } from '../redes/db.mjs';
import { igualesSinPista } from './db/consultas.mjs';

const AHORA = new Date('2026-11-21T15:00:00.000Z');
const sql = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const CUERPO = ['Primer párrafo de la nota privada de opinión.', 'Segundo párrafo con más texto.', 'Tercer párrafo para cerrar.'];

function montar() {
  const { sqlite, env } = baseDePrueba();
  for (const s of sql('../redaccion/telegram/schema-redaccion.sql').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'))) sqlite.exec(s);
  sqlite.exec(sql('../redes/schema-redes.sql'));
  const cache = cacheDePrueba();
  cache.delete = async (p) => cache.m.delete(p.url);
  const sitio = crearSitio({ ahora: () => AHORA, traer: async () => new Response('', { status: 500 }) });
  const ir = (ruta, { metodo = 'GET', cookie = null, cuerpo = null } = {}) => sitio.manejar(new Request(`https://radarbalcarce.com${ruta}`, { method: metodo, headers: cookie ? { cookie: `panel=${cookie}` } : {}, ...(cuerpo ? { body: cuerpo } : {}) }), env, null, { cache });
  let n = 0;
  async function sesion() {
    const t = `tokenDePruebaParaEntrar-${++n}-abcdefghij`;
    sqlite.prepare('INSERT INTO panel_accesos (token, vence) VALUES (?, ?)').run(await sha256Hex(t), new Date(AHORA.getTime() + 15 * 60000).toISOString());
    const r = await ir('/panel/entrar', { metodo: 'POST', cuerpo: new URLSearchParams({ t }) });
    const cookie = /^panel=([^;]+)/.exec(r.headers.get('set-cookie'))[1];
    return { cookie, csrf: await csrfDe(cookie) };
  }
  const post = (ruta, s, campos = {}) => { const fd = new FormData(); for (const [k, v] of Object.entries(campos)) for (const x of [].concat(v)) fd.append(k, x); fd.append('csrf', s.csrf); return ir(ruta, { metodo: 'POST', cookie: s.cookie, cuerpo: fd }); };
  const fila = (id) => sqlite.prepare('SELECT * FROM notas WHERE id = ?').get(id);
  return { sqlite, env, cache, ir, sesion, post, fila };
}

const nota = (o = {}) => ({ id: 'hpronto', titulo: 'Lo usaron de carnada: una opinión sobre Revista Pronto', bajada: 'Una opinión de Hernán Accomo.', seccion: 'Balcarce', firma: 'Hernán Accomo', cuerpo: CUERPO, estado: 'borrador', ...o });
const TOKEN = 'T0kenDePruebaMuyLargoEImposibleDeAdivinar_0123456789';
const cargar = (t, n = nota(), token = TOKEN) => t.sqlite.exec(sqlDeNota(n, AHORA.toISOString(), { token: () => token }));

test('cargar.mjs con estado «borrador»: queda invisible (estado borrador, sin fecha de publicación), con su código en la ficha, y no sale a las redes', async () => {
  const t = montar();
  cargar(t, nota({ redes: { lista: ['posteo', 'reel'], voz: 'mia' } }));
  const f = t.fila('hpronto');
  assert.equal(f.estado, 'borrador');
  assert.equal(f.origen, 'redaccion');
  assert.equal(f.publicada_en, null);
  assert.equal(JSON.parse(f.ficha).vista.token, TOKEN);
  // lo que pidió para las redes queda guardado, pero ninguna lectura de las redes lo ve mientras sea borrador
  assert.deepEqual(await notasPropiasParaRedes(t.env, { desdeISO: '2026-11-01T00:00:00.000Z' }), []);
  assert.equal(JSON.parse(f.redes).voz, 'mia');
});

test('el enlace privado: la nota con su formato real, con aviso de borrador, noindex, sin anuncios, sin caché y sin Referer', async () => {
  const t = montar();
  cargar(t);
  const r = await t.ir(`/borrador/hpronto/${TOKEN}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  const h = await r.text();
  assert.match(h, /BORRADOR privado de Radar Balcarce/);
  assert.match(h, /Lo usaron de carnada: una opinión sobre Revista Pronto/);
  assert.match(h, /Primer párrafo de la nota privada/);
  assert.match(h, /Hernán Accomo/);
  assert.match(h, /<meta name="robots" content="noindex,nofollow">/);
  assert.doesNotMatch(h, /googlesyndication|data-anunciante/);
  assert.equal(t.cache.m.size, 0, 'nada del borrador va a la caché pública');
  // el contador propio no cuenta la lectura
  assert.equal(t.sqlite.prepare("SELECT COUNT(*) AS c FROM lecturas_dia").get().c, 0);
});

test('un código mal, una nota que no existe, sin código o una nota que no es un borrador dan la misma 404 (nunca se sabe qué falló)', async () => {
  const t = montar();
  cargar(t);
  cargar(t, nota({ id: 'otrabor', titulo: 'Otra nota' }), 'OtroCodigoDistintoPeroTambienMuyLargo_9876543210');
  const cuerpos = new Set();
  for (const ruta of [`/borrador/hpronto/${TOKEN.slice(0, -1)}X`, `/borrador/hpronto/${TOKEN}X`, '/borrador/hpronto/corto', '/borrador/zzzzzzz/' + TOKEN, `/borrador/otrabor/${TOKEN}`, '/borrador/hpronto', '/borrador/hpronto/']) {
    const r = await t.ir(ruta);
    assert.equal(r.status, 404, ruta);
    assert.match(r.headers.get('x-robots-tag'), /noindex/, ruta);
    cuerpos.add((await r.text()).length);
  }
  assert.equal(cuerpos.size, 1, 'la misma respuesta siempre');
  // una nota del motor (no es de una persona) ni con su código se muestra
  t.sqlite.prepare("UPDATE notas SET origen = 'nucleo' WHERE id = 'otrabor'").run();
  assert.equal((await t.ir('/borrador/otrabor/OtroCodigoDistintoPeroTambienMuyLargo_9876543210')).status, 404);
  // sin código guardado (enlace apagado) tampoco
  t.sqlite.prepare("UPDATE notas SET ficha = '{}' WHERE id = 'hpronto'").run();
  assert.equal((await t.ir(`/borrador/hpronto/${TOKEN}`)).status, 404);
});

test('igualesSinPista compara completo y respeta el largo', () => {
  assert.equal(igualesSinPista('abc', 'abc'), true);
  assert.equal(igualesSinPista('abc', 'abd'), false);
  assert.equal(igualesSinPista('abc', 'abcd'), false);
  assert.equal(igualesSinPista('', ''), true);
  assert.equal(igualesSinPista(undefined, 'a'), false);
});

test('mientras es borrador no está en la portada, las secciones, el mapa, el feed, el buscador ni la página de la nota; y robots.txt corta /borrador/', async () => {
  const t = montar();
  cargar(t);
  for (const ruta of ['/', '/seccion/balcarce', '/sitemap-2026-11.xml', '/sitemap-news.xml', '/rss.xml', '/buscar?q=Revista', '/agentes/ultimas.json', '/nota/lo-usaron-de-carnada-una-opinion-sobre-revista-pronto-hpronto']) {
    const r = await t.ir(ruta);
    const cuerpo = await r.text();
    assert.doesNotMatch(cuerpo, /hpronto|usaron de carnada/, ruta);
  }
  assert.equal((await t.ir('/nota/lo-usaron-de-carnada-una-opinion-sobre-revista-pronto-hpronto')).status === 200, false);
  assert.match(await (await t.ir('/robots.txt')).text(), /Disallow: \/borrador\//);
});

test('recargar el archivo no cambia el enlace ni vuelve a ocultar o a pisar lo publicado; el texto sí se actualiza', async () => {
  const t = montar();
  cargar(t);
  cargar(t, nota({ cuerpo: [...CUERPO, 'Un cuarto párrafo nuevo.'] }), 'UnCodigoNuevoQueNoDebeReemplazarAlViejo_0000000000');
  const ficha = JSON.parse(t.fila('hpronto').ficha);
  assert.equal(ficha.vista.token, TOKEN, 'el enlace que ya se mandó sigue valiendo');
  assert.match(await (await t.ir(`/borrador/hpronto/${TOKEN}`)).text(), /Un cuarto párrafo nuevo/);
  // si ya está publicada, volver a cargarla como borrador no la saca del aire
  t.sqlite.prepare("UPDATE notas SET estado = 'publicada', publicada_en = ? WHERE id = 'hpronto'").run(AHORA.toISOString());
  cargar(t);
  assert.equal(t.fila('hpronto').estado, 'publicada');
  assert.throws(() => sqlDeNota({ ...nota(), estado: 'otro' }), /estado inválido/);
});

test('el panel: el borrador muestra su enlace (sólo ahí), publicar lo pasa a publicada con la fecha de ese momento, el enlace redirige a la nota y la lista pública ya la muestra', async () => {
  const t = montar();
  cargar(t);
  const s = await t.sesion();
  const pagina = await (await t.ir('/panel/borrador/hpronto', { cookie: s.cookie })).text();
  assert.ok(pagina.includes(`https://radarbalcarce.com/borrador/hpronto/${TOKEN}`), 'el panel muestra el enlace para copiarlo');
  assert.match(pagina, /Apagar el enlace/);
  const r = await t.post('/panel/borrador/hpronto/publicar', s);
  assert.equal(r.status, 303);
  const f = t.fila('hpronto');
  assert.equal(f.estado, 'publicada');
  assert.equal(f.publicada_en, AHORA.toISOString());
  assert.equal(t.sqlite.prepare("SELECT publicada_en FROM sitio_notas WHERE id = 'hpronto'").get().publicada_en, AHORA.toISOString());
  const enlace = await t.ir(`/borrador/hpronto/${TOKEN}`);
  assert.equal(enlace.status, 302);
  assert.match(enlace.headers.get('location'), /^\/nota\/.+-hpronto$/);
  assert.equal((await t.ir(enlace.headers.get('location'))).status, 200);
  assert.match(await (await t.ir('/seccion/balcarce')).text(), /usaron de carnada/);
  assert.match(await (await t.ir('/sitemap-2026-11.xml')).text(), /hpronto/);
});

test('el panel: una nota cargada con redes y la voz de Hernán las conserva al publicarse (sin recargarla) y el botón avisa qué va a salir y con qué voz', async () => {
  const t = montar();
  cargar(t, nota({ redes: { lista: ['posteo', 'reel'], voz: 'mia', sinAviso: true } }));
  const s = await t.sesion();
  const pagina = await (await t.ir('/panel/borrador/hpronto', { cookie: s.cookie })).text();
  assert.match(pagina, /Qué sale a las redes al publicar/);
  assert.match(pagina, /la voz de Hernán \(clonada\)/);
  assert.doesNotMatch(pagina, /Sin el aviso de voz con IA/, 'desde el 22/11 el aviso no va nunca: la vista previa no lo nombra');
  assert.match(pagina, /posteo, reel/);
  await t.post('/panel/borrador/hpronto/publicar', s);
  const redes = JSON.parse(t.fila('hpronto').redes);
  assert.deepEqual(redes.lista, ['posteo', 'reel']);
  assert.equal(redes.voz, 'mia');
  assert.equal(redes.sinAviso, true);
  assert.equal(redes.confirmada, true);
});

test('el panel: crear el enlace de un borrador hecho ahí, usarlo, apagarlo (deja de andar) y crear otro distinto', async () => {
  const t = montar();
  const s = await t.sesion();
  const r = await t.post('/panel/pedir', s, { titulo: 'Nota creada en el panel', bajada: 'La bajada.', seccion: 'Balcarce', cuerpo: CUERPO.join('\n\n'), firma: 'Hernán Accomo' });
  const id = /\/panel\/borrador\/([a-z0-9]{7})/.exec(r.headers.get('location'))[1];
  let pagina = await (await t.ir(`/panel/borrador/${id}`, { cookie: s.cookie })).text();
  assert.match(pagina, /Crear el enlace privado/);
  assert.doesNotMatch(pagina, /\/borrador\/[a-z0-9]{7}\/[A-Za-z0-9_-]{43}/);
  assert.match(r.headers.get('location'), /ok=borrador-guardado/);
  assert.match((await t.post(`/panel/borrador/${id}/compartir`, s)).headers.get('location'), /ok=enlace-creado/);
  pagina = await (await t.ir(`/panel/borrador/${id}`, { cookie: s.cookie })).text();
  const m = /https:\/\/radarbalcarce\.com\/borrador\/([a-z0-9]{7})\/([A-Za-z0-9_-]{43})/.exec(pagina);
  assert.ok(m, 'el código tiene 43 caracteres (32 bytes al azar)');
  const privado = `/borrador/${id}/${m[2]}`;
  assert.equal((await t.ir(privado)).status, 200);
  assert.match((await t.post(`/panel/borrador/${id}/compartir`, s)).headers.get('location'), /ok=enlace-listo/); // no cambia
  assert.equal((await t.ir(privado)).status, 200);
  assert.match((await t.post(`/panel/borrador/${id}/dejar-de-compartir`, s)).headers.get('location'), /ok=enlace-apagado/);
  assert.equal((await t.ir(privado)).status, 404);
  await t.post(`/panel/borrador/${id}/compartir`, s);
  const otro = /\/borrador\/[a-z0-9]{7}\/([A-Za-z0-9_-]{43})/.exec(await (await t.ir(`/panel/borrador/${id}`, { cookie: s.cookie })).text())[1];
  assert.notEqual(otro, m[2]);
  assert.equal((await t.ir(privado)).status, 404, 'el viejo sigue sin andar');
  // sin sesión del panel no se puede crear ni apagar nada
  assert.doesNotMatch((await t.ir(`/panel/borrador/${id}/compartir`, { metodo: 'POST', cuerpo: new FormData() })).headers.get('location') ?? '', /enlace-/);
});

test('el panel: pedir el reel eligiendo la voz de Hernán la guarda (sin la casilla del aviso, que ya no existe), la locutora no deja rastro y una voz rara se rechaza', async () => {
  const t = montar();
  cargar(t, nota({ id: 'pubnota', estado: 'publicada', foto: [{ url: 'https://radarbalcarce.com/fotos-notas/a.jpg', credito: 'Foto', pendiente: false }] }));
  const s = await t.sesion();
  const base = { formato: 'reel', destinos: ['instagram'], fotos: ['0'] };
  let r = await t.post('/panel/nota/pubnota/reel', s, { ...base, voz: 'mia', sin_aviso: 'si' });
  assert.match(r.headers.get('location'), /ok=reel-pedido-voz-propia/);
  let redes = JSON.parse(t.fila('pubnota').redes);
  assert.equal(redes.voz, 'mia');
  assert.equal(redes.sinAviso, undefined, 'la casilla «Sin el aviso…» ya no existe (27/11/2026): no se guarda nada');
  const pantalla = await (await t.ir('/panel/nota/pubnota/reel', { cookie: s.cookie })).text();
  assert.match(pantalla, /name="voz" value="mia" checked/);
  assert.doesNotMatch(pantalla, /name="sin_aviso"/, 'la pantalla del reel no ofrece la casilla del aviso');
  r = await t.post('/panel/nota/pubnota/reel', s, { ...base, voz: 'locutora', sin_aviso: 'si' });
  assert.match(r.headers.get('location'), /ok=reel-pedido$/);
  redes = JSON.parse(t.fila('pubnota').redes);
  assert.equal(redes.voz, undefined);
  assert.equal(redes.sinAviso, undefined);
  r = await t.post('/panel/nota/pubnota/reel', s, { ...base, voz: 'otra' });
  assert.match(r.headers.get('location') ?? (await r.text()), /error=voz|No entendí la voz/);
  // sin elegir nada: la locutora de siempre
  r = await t.post('/panel/nota/pubnota/reel', s, base);
  assert.match(r.headers.get('location'), /ok=reel-pedido$/);
});
