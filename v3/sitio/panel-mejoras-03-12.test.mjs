// Pruebas de las cinco mejoras del panel del 3/12/2026: «En dos líneas» editable, firma/fuente/video/gráfico al editar una nota publicada, encuadre por foto (y cómo lo dibuja el sitio),
// las redes dentro de «Cargar una nota» y la casilla «Que salga ya». Sin red: SQLite en memoria, un depósito falso y un `fetch` de GitHub falso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearSitio } from './sitio.mjs';
import { baseDePrueba, cacheDePrueba, insertarNota } from './ayuda-pruebas.mjs';
import { sha256Hex, csrfDe, MINUTOS_ENTRE_DESPERTARES, WORKFLOW_DE_PIEZAS } from './panel.mjs';
import { imagenODePlaca } from './vistas/portada.mjs';
import { conEncuadre, fotosDelFormulario } from './panel-pedir.mjs';

const AHORA = new Date('2026-12-03T15:00:00.000Z');
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const NOTA = '/panel/nota/abc1234';
const sql = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

function montar({ token = 'token-de-prueba' } = {}) {
  const { sqlite, env } = baseDePrueba();
  for (const s of sql('../redaccion/telegram/schema-redaccion.sql').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'))) sqlite.exec(s);
  const objetos = new Map();
  env.FOTOS = { async put(k, v, o) { objetos.set(k, { bytes: v, ...o }); }, async get(k) { const x = objetos.get(k); return x ? { body: x.bytes, httpMetadata: x.httpMetadata } : null; } };
  if (token) env.GITHUB_TOKEN_ACCIONES = token;
  const cache = cacheDePrueba();
  cache.borradas = [];
  cache.delete = async (p) => { cache.borradas.push(p.url); return cache.m.delete(p.url); };
  const reloj = { ahora: AHORA };
  // GitHub falso: anota cada pedido de «despertar» y contesta con el estado que se le diga (204 = lanzado).
  const gh = { llamadas: [], estado: 204, falla: false };
  const traerGithub = async (url, init) => {
    gh.llamadas.push({ url: String(url), cuerpo: JSON.parse(init.body), cabeceras: init.headers });
    if (gh.falla) throw new Error('sin red');
    return new Response(null, { status: gh.estado });
  };
  const sitio = crearSitio({ ahora: () => reloj.ahora, traer: async () => new Response('', { status: 500 }), traerGithub });
  const ir = (ruta, { metodo = 'GET', cookie = null, cuerpo = null } = {}) => sitio.manejar(new Request(`https://radarbalcarce.com${ruta}`, {
    method: metodo, headers: { ...(cookie ? { cookie: `panel=${cookie}` } : {}) }, ...(cuerpo ? { body: cuerpo } : {}),
  }), env, null, { cache });
  let n = 0;
  async function sesion() {
    const t = `tokenDePruebaParaEntrar-${++n}-abcdefghij`;
    sqlite.prepare('INSERT INTO panel_accesos (token, vence) VALUES (?, ?)').run(await sha256Hex(t), new Date(reloj.ahora.getTime() + 15 * 60000).toISOString());
    const r = await ir('/panel/entrar', { metodo: 'POST', cuerpo: new URLSearchParams({ t }) });
    const cookie = /^panel=([^;]+)/.exec(r.headers.get('set-cookie'))[1];
    return { cookie, csrf: await csrfDe(cookie) };
  }
  const post = (ruta, s, campos) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(campos)) for (const x of [].concat(v)) fd.append(k, x);
    if (!('csrf' in campos)) fd.append('csrf', s.csrf);
    return ir(ruta, { metodo: 'POST', cookie: s.cookie, cuerpo: fd });
  };
  const fila = (id = 'abc1234') => sqlite.prepare('SELECT * FROM notas WHERE id = ?').get(id);
  const sitioNota = (id = 'abc1234') => sqlite.prepare('SELECT * FROM sitio_notas WHERE id = ?').get(id);
  return { sqlite, env, objetos, cache, reloj, gh, ir, sesion, post, fila, sitioNota };
}

const NOTA_OK = (o = {}) => ({
  titulo: 'Se inauguró la sala nueva del club', bajada: 'Una obra esperada por los socios.', seccion: 'Balcarce',
  cuerpo: 'Primer párrafo con lo central.\n\nSegundo párrafo con más datos.\n\nTercer párrafo para cerrar.', firma: 'Hernán Accomo', ...o,
});
const TEXTO = (o = {}) => ({ titulo: 'Se inauguró la nueva sala del hospital', bajada: 'La obra tardó dos años.', cuerpo: 'Primer párrafo de la nota.\n\nSegundo párrafo con más datos.', seccion: 'Balcarce', ...o });
const idDe = (r) => /\/panel\/borrador\/([a-z0-9]{7})/.exec(r.headers.get('location'))[1];
const foto = (nombre = 'a.jpg') => new File([JPG], nombre, { type: 'image/jpeg' });
const GRAFICO = { grafico_titulo: 'Precios', grafico_tipo: 'barras', grafico_unidad: '$', grafico_fuente: 'Relevamiento propio', grafico_filas: 'Uno: 10\nDos: 20\nTres: 30' };

// ------------------------------------------------------------------------------------------------------------ 1. «En dos líneas»

test('en dos líneas: al crear usa el campo (vacío = la bajada); al editar el borrador guarda lo que venga y el formulario lo trae precargado', async () => {
  const t = montar();
  const s = await t.sesion();
  const h = await (await t.ir('/panel/pedir', { cookie: s.cookie })).text();
  assert.match(h, /name="en_dos_lineas"/);
  assert.ok(h.includes('Resumen que aparece en el cuadro "En dos líneas" de la nota y en el texto de Facebook. Si lo dejás vacío se usa la bajada.'));
  const a = idDe(await t.post('/panel/pedir', s, NOTA_OK({ en_dos_lineas: 'Abrió la sala nueva y ya funciona.' })));
  assert.equal(t.fila(a).en_dos_lineas, 'Abrió la sala nueva y ya funciona.');
  const b = idDe(await t.post('/panel/pedir', s, NOTA_OK({ titulo: 'Otra nota del club', en_dos_lineas: '   ' })));
  assert.equal(t.fila(b).en_dos_lineas, 'Una obra esperada por los socios.', 'vacío = la bajada, como hasta hoy');
  const editar = await (await t.ir(`/panel/borrador/${a}/editar`, { cookie: s.cookie })).text();
  assert.match(editar, /id="en-dos-lineas"[^>]*>Abrió la sala nueva y ya funciona\.<\/textarea>/);
  const vacio = await (await t.ir(`/panel/borrador/${b}/editar`, { cookie: s.cookie })).text();
  assert.match(vacio, /id="en-dos-lineas"[^>]*><\/textarea>/, 'si seguía a la bajada, el campo viene vacío');
  await t.post(`/panel/borrador/${a}/editar`, s, NOTA_OK({ en_dos_lineas: 'Otro resumen.' }));
  assert.equal(t.fila(a).en_dos_lineas, 'Otro resumen.');
  await t.post(`/panel/borrador/${a}/editar`, s, NOTA_OK({ bajada: 'Bajada nueva.', en_dos_lineas: '' }));
  assert.equal(t.fila(a).en_dos_lineas, 'Bajada nueva.', 'vacío = la bajada');
  // Más de 400 letras: error con texto fijo y nada cambia.
  const largo = await t.post(`/panel/borrador/${a}/editar`, s, NOTA_OK({ en_dos_lineas: 'x'.repeat(401) }));
  assert.equal(largo.status, 400);
  assert.match(await largo.text(), /«En dos líneas» puede tener como mucho 400 letras/);
  assert.equal(t.fila(a).en_dos_lineas, 'Bajada nueva.');
});

test('en dos líneas en una nota publicada: precargado, se guarda, queda anotado en correcciones, la dirección no cambia y se purga la caché; vacío = bajada', async () => {
  const t = montar();
  insertarNota(t.sqlite, { en_dos_lineas: 'Resumen que escribió la IA.' });
  const s = await t.sesion();
  const h = await (await t.ir(NOTA, { cookie: s.cookie })).text();
  assert.match(h, /id="en-dos-lineas"[^>]*>Resumen que escribió la IA\.<\/textarea>/);
  let r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), en_dos_lineas: 'Un resumen mejor, corregido a mano.' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=texto`);
  assert.equal(t.fila().en_dos_lineas, 'Un resumen mejor, corregido a mano.');
  const corr = JSON.parse(t.fila().ficha).correcciones;
  assert.deepEqual(corr.map((c) => [c.campo, c.antes, c.despues]), [['en_dos_lineas', 'Resumen que escribió la IA.', 'Un resumen mejor, corregido a mano.']]);
  assert.ok(t.cache.borradas.some((u) => u.endsWith('/')), 'purga la portada igual que antes');
  // Sin tocar nada: sin cambios.
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), en_dos_lineas: 'Un resumen mejor, corregido a mano.' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=sin-cambios`);
  // Vacío = la bajada (y se anota, porque era un resumen propio).
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), en_dos_lineas: '' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=texto`);
  assert.equal(t.fila().en_dos_lineas, 'La obra tardó dos años.');
  assert.equal(JSON.parse(t.fila().ficha).correcciones.length, 2);
  // Si el resumen seguía a la bajada y la bajada cambia con el campo vacío, lo sigue sin anotar otra corrección aparte.
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO({ bajada: 'Bajada reescrita.' }), en_dos_lineas: '' });
  assert.equal(t.fila().en_dos_lineas, 'Bajada reescrita.');
  assert.deepEqual(JSON.parse(t.fila().ficha).correcciones.map((c) => c.campo), ['en_dos_lineas', 'en_dos_lineas', 'bajada']);
  // Un pedido sin el campo (otro cliente) no toca el resumen.
  await t.post(`${NOTA}/texto`, s, TEXTO({ bajada: 'Otra bajada más.' }));
  assert.equal(t.fila().en_dos_lineas, 'Bajada reescrita.');
  // Demasiado largo: error y nada cambia.
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), en_dos_lineas: 'x'.repeat(401) });
  assert.equal(r.headers.get('location'), `${NOTA}?error=dos-lineas`);
  // El cuadro de la nota del sitio muestra el resumen guardado.
  t.sqlite.prepare("UPDATE notas SET en_dos_lineas = 'Resumen a la vista.' WHERE id = 'abc1234'").run();
  const sitio = await (await t.ir(`/nota/${t.sitioNota()?.slug ?? 'se-inauguro-la-nueva-sala-del-hospital'}-abc1234`)).text();
  assert.match(sitio, /En dos líneas<\/strong>Resumen a la vista\./);
});

// ------------------------------------------------------------------------------------------------------------ 2. firma, fuente, video y gráfico en notas publicadas

test('nota publicada: firma, fuente, video de YouTube y gráfico propio se editan, precargados, con las mismas reglas del borrador, anotados en correcciones y sin cambiar la dirección', async () => {
  const t = montar();
  insertarNota(t.sqlite, { firma: 'Radar Balcarce' });
  const s = await t.sesion();
  const slugAntes = 'se-inauguro-la-nueva-sala-del-hospital';
  const h = await (await t.ir(NOTA, { cookie: s.cookie })).text();
  assert.match(h, /name="complementos" value="si"/);
  assert.match(h, /id="firma" name="firma" value="Radar Balcarce"/);
  assert.match(h, /name="fuente_medio" value="Diario A"/);
  assert.match(h, /name="fuente_url" value="https:\/\/a\.example\/1"/);
  assert.match(h, /Esta nota tiene 2 fuentes: acá se cambia la primera/);
  assert.match(h, /name="video" /);
  assert.match(h, /name="grafico_filas"/);
  const campos = (o = {}) => ({ ...TEXTO({ titulo: 'Se inauguró la nueva sala del hospital' }), complementos: 'si', firma: 'Radar Balcarce', fuente_medio: 'Diario A', fuente_url: 'https://a.example/1', ...o });
  // Reenviar lo mismo: sin cambios (la fuente de dos medios no se pierde).
  assert.equal((await t.post(`${NOTA}/texto`, s, campos())).headers.get('location'), `${NOTA}?ok=sin-cambios`);
  // Cambiar todo junto.
  const r = await t.post(`${NOTA}/texto`, s, campos({ titulo: 'Título nuevo de la sala', firma: 'Hernán Accomo', fuente_medio: 'Municipalidad', fuente_url: 'https://www.balcarce.gob.ar/obras', video: 'https://youtu.be/dQw4w9WgXcQ', video_titulo: 'La sala por dentro', ...GRAFICO }));
  assert.equal(r.headers.get('location'), `${NOTA}?ok=texto`);
  const f = t.fila();
  assert.equal(f.firma, 'Hernán Accomo');
  const fuentes = JSON.parse(f.fuentes);
  assert.deepEqual(fuentes[0], { medio: 'Municipalidad', url: 'https://www.balcarce.gob.ar/obras' });
  assert.deepEqual(fuentes[1], { medio: 'Diario B', url: 'https://b.example/2' }, 'las otras fuentes de una nota automática quedan como están');
  assert.deepEqual(JSON.parse(t.sitioNota().extra).video, { youtube: 'dQw4w9WgXcQ', titulo: 'La sala por dentro' });
  const ficha = JSON.parse(f.ficha);
  assert.equal(ficha.grafico.titulo, 'Precios');
  assert.equal(ficha.grafico.datos.length, 3);
  assert.deepEqual(ficha.correcciones.map((c) => c.campo).sort(), ['firma', 'fuente', 'grafico', 'titulo', 'video']);
  assert.ok(ficha.correcciones.every((c) => c.por === 'Hernán (panel)' && typeof c.antes === 'string' && typeof c.despues === 'string'));
  assert.equal(t.sitioNota().slug, slugAntes, 'la dirección no cambia aunque cambie el título');
  assert.ok(t.cache.borradas.some((u) => u.includes(`/nota/${slugAntes}-abc1234`)));
  // La edición vuelve con todo precargado.
  const otra = await (await t.ir(NOTA, { cookie: s.cookie })).text();
  assert.match(otra, /id="firma" name="firma" value="Hernán Accomo"/);
  assert.match(otra, /name="video" value="dQw4w9WgXcQ"/);
  assert.match(otra, /name="video_titulo" value="La sala por dentro"/);
  assert.match(otra, /name="grafico_titulo" value="Precios"/);
  assert.match(otra, /Uno: 10\nDos: 20\nTres: 30/);
  // Y la nota del sitio muestra el video.
  assert.match(await (await t.ir(`/nota/${slugAntes}-abc1234`)).text(), /dQw4w9WgXcQ/);
  // Reenviar lo mismo, ahora con el título nuevo: sin cambios.
  const mismo = campos({ titulo: 'Título nuevo de la sala', firma: 'Hernán Accomo', fuente_medio: 'Municipalidad', fuente_url: 'https://www.balcarce.gob.ar/obras', video: 'dQw4w9WgXcQ', video_titulo: 'La sala por dentro', ...GRAFICO });
  assert.equal((await t.post(`${NOTA}/texto`, s, mismo)).headers.get('location'), `${NOTA}?ok=sin-cambios`);
  // Sacar el video, la fuente y el gráfico (campos vacíos).
  await t.post(`${NOTA}/texto`, s, campos({ titulo: 'Título nuevo de la sala', firma: 'Hernán Accomo', fuente_medio: '', fuente_url: '' }));
  assert.equal(JSON.parse(t.fila().fuentes).length, 1, 'se sacó la primera; queda la otra');
  assert.equal(t.sitioNota().extra, null);
  assert.equal(JSON.parse(t.fila().ficha).grafico, undefined);
});

test('nota publicada: las mismas validaciones del borrador (firma, fuente con https, video de YouTube, gráfico completo) y no cambia nada si algo no vale', async () => {
  const t = montar();
  insertarNota(t.sqlite);
  const s = await t.sesion();
  const antes = JSON.stringify(t.fila());
  const campos = (o) => ({ ...TEXTO(), complementos: 'si', firma: 'Radar', fuente_medio: 'Diario A', fuente_url: 'https://a.example/1', ...o });
  const casos = [
    [{ firma: '' }, 'firma'], [{ firma: 'x'.repeat(81) }, 'firma'], [{ fuente_url: 'http://a.example/1' }, 'fuente-enlace'], [{ fuente_medio: 'x'.repeat(81) }, 'fuente-medio'],
    [{ video: 'https://vimeo.com/123' }, 'video'], [{ grafico_titulo: 'Sólo el título' }, 'grafico'], [{ ...GRAFICO, grafico_filas: 'Uno sin número' }, 'grafico-fila'], [{ ...GRAFICO, grafico_filas: 'Uno: 10\nDos: 20' }, 'grafico-pocas-filas'],
  ];
  for (const [o, error] of casos) {
    const r = await t.post(`${NOTA}/texto`, s, campos(o));
    assert.equal(r.headers.get('location'), `${NOTA}?error=${error}`, JSON.stringify(o));
  }
  assert.equal(JSON.stringify(t.fila()), antes);
  assert.equal(t.sitioNota(), undefined, 'ni siquiera se crea la fila de sitio_notas');
  // Sin la marca `complementos` (un formulario viejo) no se toca la firma ni la fuente.
  await t.post(`${NOTA}/texto`, s, TEXTO({ bajada: 'Otra bajada.' }));
  assert.equal(t.fila().firma, 'Redacción Radar Balcarce');
});

// ------------------------------------------------------------------------------------------------------------ 3. encuadre por foto

test('encuadre: «Guardar las fotos» guarda foco arriba o abajo y entera; centro lo saca; sin el campo no se toca; la ficha lo muestra elegido', async () => {
  const t = montar();
  const fotos = [1, 2, 3, 4].map((n) => ({ url: `https://radarbalcarce.com/fotos-notas/f${n}.jpg`, credito: 'Foto: X', alt: '' }));
  fotos[3].foco = 'abajo';
  insertarNota(t.sqlite, { foto: JSON.stringify(fotos) });
  const s = await t.sesion();
  const h = await (await t.ir(NOTA, { cookie: s.cookie })).text();
  assert.match(h, /name="encuadre_0"/);
  for (const texto of ['Recortada al centro', 'Recortada, foco arriba', 'Recortada, foco abajo', 'Entera (sin recortar)']) assert.ok(h.includes(texto), texto);
  assert.match(h, /id="encuadre_3" name="encuadre_3"><option value="centro">Recortada al centro<\/option><option value="arriba">Recortada, foco arriba<\/option><option value="abajo" selected>/);
  const base = { accion: 'guardar', portada: '0', credito_0: 'a', credito_1: 'b', credito_2: 'c', credito_3: 'd' };
  await t.post(`${NOTA}/fotos`, s, { ...base, encuadre_0: 'arriba', encuadre_1: 'abajo', encuadre_2: 'entera', encuadre_3: 'centro' });
  let lista = JSON.parse(t.fila().foto);
  assert.deepEqual(lista.map((f) => [f.foco ?? null, f.entera ?? null]), [['arriba', null], ['abajo', null], [null, true], [null, null]]);
  assert.equal('foco' in lista[3], false, 'centro no deja ninguna marca');
  // Un valor que no se entiende no cambia nada (la foto 0 sigue con foco arriba); esPlaca sigue siendo otra casilla y se guarda aparte.
  await t.post(`${NOTA}/fotos`, s, { ...base, placa_1: 'si', encuadre_0: 'basura', encuadre_1: 'abajo' });
  lista = JSON.parse(t.fila().foto);
  assert.equal(lista[0].foco, 'arriba');
  assert.equal(lista[1].esPlaca, true);
  assert.equal(lista[1].foco, 'abajo');
  // Sin ningún campo `encuadre_<n>` (un formulario viejo) las fotos quedan como están.
  await t.post(`${NOTA}/fotos`, s, base);
  assert.equal(JSON.parse(t.fila().foto)[0].foco, 'arriba');
});

test('encuadre: al subir fotos (a la nota y al crear una nueva) cada una lleva su encuadre', async () => {
  const t = montar();
  insertarNota(t.sqlite, { foto: null });
  const s = await t.sesion();
  await t.post(`${NOTA}/fotos`, s, { accion: 'subir', fotos: [foto('a.jpg'), foto('b.jpg'), foto('c.jpg')], encuadre: ['arriba', 'entera', 'centro'], credito: 'X' });
  const lista = JSON.parse(t.fila().foto);
  assert.deepEqual(lista.map((f) => [f.foco ?? null, f.entera ?? null]), [['arriba', null], [null, true], [null, null]]);
  const id = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK(), fotos: [foto('a.jpg'), foto('b.jpg')], encuadre: ['abajo', 'entera'], placa: ['1'] }));
  const nuevas = JSON.parse(t.fila(id).foto);
  assert.deepEqual(nuevas.map((f) => [f.foco ?? null, f.entera ?? null, f.esPlaca ?? null]), [['abajo', null, null], [null, true, true]]);
  const campo = await (await t.ir('/panel/pedir', { cookie: s.cookie })).text();
  assert.match(campo, /s\.name='encuadre'/, 'el campo de fotos suma un selector de encuadre por foto');
  assert.match(campo, /Recortada, foco arriba/);
  // fotosDelFormulario: lo que no se entiende queda en «centro».
  const fd = new FormData();
  fd.append('fotos', foto()); fd.append('fotos', foto()); fd.append('encuadre', 'abajo'); fd.append('encuadre', 'cualquiera');
  assert.deepEqual(fotosDelFormulario(fd).map((e) => e.encuadre), ['abajo', 'centro']);
});

test('encuadre en el sitio: foco arriba o abajo = recorte 16:9 con object-position; entera = sin recortar con fondo; esPlaca manda; sin marca, como siempre', () => {
  const n = (foto) => ({ seccion: 'Balcarce', foto });
  const externa = { url: 'https://radarbalcarce.com/foto/abc.jpg', alt: 'x' };
  const propia = { url: 'https://radarbalcarce.com/fotos-notas/redaccion-a.jpg', alt: 'x' };
  assert.doesNotMatch(imagenODePlaca(n(externa), { ancho: 640, alto: 400 }), /object-position|fotopropia/);
  assert.match(imagenODePlaca(n({ ...externa, foco: 'arriba' }), { ancho: 640, alto: 400 }), /style="object-position:center top"/);
  assert.match(imagenODePlaca(n({ ...externa, foco: 'abajo' }), { ancho: 640, alto: 400 }), /style="object-position:center bottom"/);
  assert.match(imagenODePlaca(n({ ...externa, entera: true }), { ancho: 640, alto: 400 }), /class="fotopropia"/);
  // Desde el 3/12 una foto propia se recorta 16:9 por defecto, como las demás; entera sólo si se elige.
  assert.doesNotMatch(imagenODePlaca(n(propia), { ancho: 640, alto: 400 }), /fotopropia/);
  assert.match(imagenODePlaca(n({ ...propia, entera: true }), { ancho: 640, alto: 400 }), /class="fotopropia"/);
  const recortada = imagenODePlaca(n({ ...propia, foco: 'arriba' }), { ancho: 640, alto: 400 });
  assert.doesNotMatch(recortada, /fotopropia/);
  assert.match(recortada, /object-position:center top/);
  // El flyer o la placa gana sobre cualquier encuadre.
  const placa = imagenODePlaca(n({ ...externa, esPlaca: true, foco: 'arriba', entera: true }), { ancho: 640, alto: 400 });
  assert.match(placa, /class="fotoplaca"/);
  assert.doesNotMatch(placa, /object-position/);
  // Una marca rara no hace nada.
  assert.doesNotMatch(imagenODePlaca(n({ ...externa, foco: 'izquierda' }), { ancho: 640, alto: 400 }), /object-position/);
  assert.deepEqual(conEncuadre({ foco: 'arriba', entera: true }, 'centro'), {});
  assert.deepEqual(conEncuadre({ url: 'x' }, 'sarasa'), { url: 'x' });
});

test('encuadre en el sitio de punta a punta: la portada y la sección dibujan la foto con el foco o entera', async () => {
  const t = montar();
  const crudo = (o) => JSON.stringify({ url: 'https://fotos.example/a.jpg', credito: 'X', alt: 'La sala', ...o });
  insertarNota(t.sqlite, { foto: crudo({ foco: 'abajo' }) });
  const portada = await (await t.ir('/')).text();
  assert.match(portada, /<img style="object-position:center bottom" src="[^"]+"/);
  t.sqlite.prepare('UPDATE notas SET foto = ? WHERE id = ?').run(crudo({ entera: true }), 'abc1234');
  assert.match(await (await t.ir('/seccion/balcarce')).text(), /<img class="fotopropia" src="[^"]+"/);
  t.sqlite.prepare('UPDATE notas SET foto = ? WHERE id = ?').run(crudo({ foco: 'arriba', esPlaca: true }), 'abc1234');
  t.cache.m.clear(); // la portada ya estaba guardada en la caché de la prueba
  assert.match(await (await t.ir('/')).text(), /<img class="fotoplaca" style="background:[^"]+" src="[^"]+"/);
});

// ------------------------------------------------------------------------------------------------------------ 4. redes en «Cargar una nota»

const REDES_REEL = { redes_modo: 'elegidas', lista: ['reel'], destinos: ['instagram', 'facebook'], reel_fotos: '2', voz: 'locutora' };

test('redes en el formulario: «Sólo el sitio» por defecto; el bloque trae posteo, historia, reel, destinos, fotos, voz, sin historia, repaso, menciones y «Que salga ya»', async () => {
  const t = montar();
  const s = await t.sesion();
  const h = await (await t.ir('/panel/pedir', { cookie: s.cookie })).text();
  assert.match(h, /name="redes_modo" value="solo-web" checked/);
  assert.doesNotMatch(h, /name="redes_modo" value="elegidas" checked/);
  for (const c of ['posteo', 'historia', 'reel']) assert.match(h, new RegExp(`name="lista" value="${c}"`));
  for (const d of ['instagram', 'facebook', 'tiktok', 'youtube', 'twitter', 'threads', 'bluesky']) assert.match(h, new RegExp(`name="destinos" value="${d}"`));
  assert.match(h, /name="reel_fotos"/);
  for (const v of ['locutora', 'locutor', 'mia']) assert.match(h, new RegExp(`name="voz" value="${v}"`));
  for (const c of ['sin_historia', 'repaso', 'menciones', 'ya']) assert.match(h, new RegExp(`name="${c}"`));
  // Sin elegir redes: el borrador queda como siempre (sólo web) y publicar tampoco pide nada.
  const id = idDe(await t.post('/panel/pedir', s, NOTA_OK()));
  assert.equal(JSON.parse(t.fila(id).redes).pedidoPanel, undefined);
  await t.post(`/panel/borrador/${id}/publicar`, s, {});
  assert.deepEqual(JSON.parse(t.fila(id).redes), { eleccion: 'solo-web', lista: [], confirmada: true, elegida: AHORA.toISOString() });
  assert.equal(t.gh.llamadas.length, 0);
});

test('redes en el formulario: se guardan en el borrador (sin salir nada) y al publicar se aplican con la misma lógica de «Redes» y «Que salga en reel»', async () => {
  const t = montar();
  const s = await t.sesion();
  const id = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK(), ...REDES_REEL, fotos: [foto('a.jpg'), foto('b.jpg'), foto('c.jpg')], encuadre: ['centro', 'centro', 'centro'], repaso: 'si', menciones: '@fulano' }));
  const borrador = JSON.parse(t.fila(id).redes);
  assert.deepEqual(borrador.lista, [], 'mientras es borrador no sale nada');
  assert.deepEqual(borrador.pedidoPanel, { lista: ['reel'], destinos: ['instagram', 'facebook'], fotos: 2, voz: 'locutora', repaso: true, menciones: '@fulano' });
  const v = await (await t.ir(`/panel/borrador/${id}`, { cookie: s.cookie })).text();
  assert.match(v, /Qué sale a las redes al publicar/);
  assert.match(v, /reel · en Instagram, Facebook · 2 fotos · voz: la locutora de siempre · al próximo repaso/);
  assert.match(v, /Y sale a las redes: reel/, 'el botón Publicar lo dice antes del OK');
  const edit = await (await t.ir(`/panel/borrador/${id}/editar`, { cookie: s.cookie })).text();
  assert.match(edit, /name="redes_modo" value="elegidas" checked/);
  assert.match(edit, /name="lista" value="reel" checked/);
  assert.match(edit, /name="destinos" value="instagram" checked/);
  const r = await t.post(`/panel/borrador/${id}/publicar`, s, {});
  assert.equal(r.headers.get('location'), `/panel/nota/${id}?ok=publicada-nueva`);
  const redes = JSON.parse(t.fila(id).redes);
  assert.equal(redes.pedidoPanel, undefined);
  assert.deepEqual(redes.lista, ['reel']);
  assert.equal(redes.eleccion, 'elegidas');
  assert.equal(redes.forzada, true);
  assert.equal(redes.pedida, AHORA.toISOString());
  assert.deepEqual(redes.destinos, ['instagram', 'facebook']);
  assert.deepEqual(redes.fotos, [0, 1]);
  assert.equal(redes.repaso, true);
  assert.deepEqual(redes.menciones, ['@fulano', '@radarbalcarce']);
  assert.equal(redes.voz, undefined, 'la locutora de siempre no deja rastro');
  assert.equal(t.gh.llamadas.length, 0, 'sin «Que salga ya» no se despierta nada');
  // Es lo mismo que pedir el reel desde la nota: mismo resultado que /reel con los mismos datos.
  const g = idDe(await t.post('/panel/pedir', s, NOTA_OK({ titulo: 'Otra nota igual' })));
  await t.post(`/panel/borrador/${g}/publicar`, s, {});
  await t.post(`/panel/nota/${g}/redes`, s, { lista: ['reel'], repaso: 'si', menciones: '@fulano' });
  await t.post(`/panel/nota/${g}/reel`, s, { formato: 'reel', destinos: ['instagram', 'facebook'], fotos: ['0'], repaso: 'si' });
  // (esa nota no tiene fotos subidas: el reel no se pidió y queda como estaba)
  assert.equal(JSON.parse(t.fila(g).redes).fotos, undefined);
});

test('redes en el formulario: posteo + historia + reel con voz del locutor y sin historia; una combinación de historia y reel conserva la historia', async () => {
  const t = montar();
  const s = await t.sesion();
  const a = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK(), redes_modo: 'elegidas', lista: ['posteo', 'reel'], destinos: ['tiktok'], reel_fotos: '1', voz: 'locutor', sin_historia: 'si', fotos: [foto()], encuadre: ['centro'] }));
  await t.post(`/panel/borrador/${a}/publicar`, s, {});
  let redes = JSON.parse(t.fila(a).redes);
  assert.deepEqual(redes.lista, ['posteo', 'reel']);
  assert.equal(redes.voz, 'locutor');
  assert.equal(redes.sinHistoria, true);
  assert.deepEqual(redes.destinos, ['tiktok']);
  const b = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK({ titulo: 'Nota con las tres' }), redes_modo: 'elegidas', lista: ['posteo', 'historia', 'reel'], destinos: ['instagram'], reel_fotos: '1', voz: 'locutora', sin_historia: 'si', fotos: [foto()], encuadre: ['centro'] }));
  assert.equal(JSON.parse(t.fila(b).redes).pedidoPanel.sinHistoria, undefined, 'con la historia marcada «sin historia» no vale');
  await t.post(`/panel/borrador/${b}/publicar`, s, {});
  redes = JSON.parse(t.fila(b).redes);
  assert.deepEqual(redes.lista, ['posteo', 'historia', 'reel']);
  assert.equal(redes.eleccion, 'todo');
  assert.equal(redes.sinHistoria, undefined);
});

test('redes en el formulario: errores con texto fijo (sin formato, sin red, voz) y lo escrito no se pierde; sin foto, la nota se publica igual y avisa', async () => {
  const t = montar();
  const s = await t.sesion();
  let r = await t.post('/panel/pedir', s, { ...NOTA_OK(), redes_modo: 'elegidas' });
  assert.equal(r.status, 400);
  let e = await r.text();
  assert.match(e, /no marcaste ningún formato/);
  assert.match(e, /Se inauguró la sala nueva del club/, 'lo escrito no se pierde');
  assert.match(e, /name="redes_modo" value="elegidas" checked/);
  r = await t.post('/panel/pedir', s, { ...NOTA_OK(), redes_modo: 'elegidas', lista: ['reel'] });
  assert.match(await r.text(), /Elegí al menos una red/);
  r = await t.post('/panel/pedir', s, { ...NOTA_OK(), redes_modo: 'elegidas', lista: ['reel'], destinos: ['instagram'], voz: 'otra' });
  assert.match(await r.text(), /No entendí la voz/);
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) AS c FROM notas').get().c, 0);
  // Un posteo solo no necesita destinos ni foto.
  const p = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK({ titulo: 'Sólo posteo' }), redes_modo: 'elegidas', lista: ['posteo'] }));
  await t.post(`/panel/borrador/${p}/publicar`, s, {});
  assert.deepEqual(JSON.parse(t.fila(p).redes).lista, ['posteo']);
  // Un reel sin ninguna foto: la nota se publica igual (sólo web) y la pantalla dice por qué.
  const id = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK({ titulo: 'Reel sin foto' }), ...REDES_REEL, ya: 'si' }));
  const pub = await t.post(`/panel/borrador/${id}/publicar`, s, {});
  assert.equal(pub.headers.get('location'), `/panel/nota/${id}?ok=publicada-nueva&redes_error=sin-foto-publica`);
  assert.equal(t.fila(id).estado, 'publicada');
  assert.equal(t.gh.llamadas.length, 0, 'si no se pudo pedir, tampoco se despierta nada');
  const pagina = await (await t.ir(pub.headers.get('location'), { cookie: s.cookie })).text();
  assert.match(pagina, /La nota quedó publicada, pero no se pudo pedir lo de las redes/);
  assert.match(pagina, /ninguna foto que se pueda usar en un reel/);
  // Editar el borrador: cambiar a «Sólo el sitio» saca el pedido.
  const q = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK({ titulo: 'Para cambiar' }), ...REDES_REEL }));
  assert.ok(JSON.parse(t.fila(q).redes).pedidoPanel);
  await t.post(`/panel/borrador/${q}/editar`, s, { ...NOTA_OK({ titulo: 'Para cambiar' }), redes_modo: 'solo-web' });
  assert.equal(JSON.parse(t.fila(q).redes).pedidoPanel, undefined);
  // Un formulario sin el bloque (otro cliente) no toca lo que había.
  await t.post(`/panel/borrador/${q}/editar`, s, { ...NOTA_OK({ titulo: 'Para cambiar' }), ...REDES_REEL });
  await t.post(`/panel/borrador/${q}/editar`, s, NOTA_OK({ titulo: 'Para cambiar' }));
  assert.ok(JSON.parse(t.fila(q).redes).pedidoPanel);
});

// ------------------------------------------------------------------------------------------------------------ 5. «Que salga ya»

const el = (t) => t.gh.llamadas;

test('que salga ya: tres lugares con la casilla (formulario nuevo, «Redes» de la nota y «Que salga en reel»)', async () => {
  const t = montar();
  insertarNota(t.sqlite);
  const s = await t.sesion();
  for (const ruta of ['/panel/pedir', NOTA, `${NOTA}/reel`]) {
    const h = await (await t.ir(ruta, { cookie: s.cookie })).text();
    assert.match(h, /name="ya" value="si"/, ruta);
    assert.ok(h.includes('Que salga ya (no esperar a la vuelta de cada hora)'), ruta);
  }
});

test('que salga ya en la nota publicada: despierta v3-piezas.yml con automatico=false (nunca solo, rehacer ni ahora), avisa, y no lo repite en 10 minutos', async () => {
  const t = montar();
  insertarNota(t.sqlite);
  const s = await t.sesion();
  let r = await t.post(`${NOTA}/redes`, s, { lista: ['reel'], ya: 'si' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=redes&ya=listo`);
  assert.equal(el(t).length, 1);
  assert.match(el(t)[0].url, new RegExp(`/actions/workflows/${WORKFLOW_DE_PIEZAS.replace('.', '\\.')}/dispatches$`));
  assert.equal(WORKFLOW_DE_PIEZAS, 'v3-piezas.yml');
  assert.deepEqual(el(t)[0].cuerpo, { ref: 'main', inputs: { automatico: 'false' } });
  assert.equal(el(t)[0].cabeceras.Authorization, 'Bearer token-de-prueba');
  assert.equal(JSON.parse(t.fila().redes).despertada, AHORA.toISOString());
  const h = await (await t.ir(`${NOTA}?ok=redes&ya=listo`, { cookie: s.cookie })).text();
  assert.ok(h.includes('Listo: se está armando, sale en unos 15 a 30 minutos.'));
  // Dos minutos después, la misma nota: no se despierta de nuevo.
  t.reloj.ahora = new Date(AHORA.getTime() + 2 * 60000);
  r = await t.post(`${NOTA}/reel`, s, { destinos: ['instagram'], fotos: ['0'], ya: 'si' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=reel-pedido&ya=repetida`);
  assert.equal(el(t).length, 1);
  assert.ok((await (await t.ir(r.headers.get('location'), { cookie: s.cookie })).text()).includes('Ya se había pedido hace unos minutos'));
  // Pasados los 10 minutos, sí.
  t.reloj.ahora = new Date(AHORA.getTime() + (MINUTOS_ENTRE_DESPERTARES + 1) * 60000);
  r = await t.post(`${NOTA}/redes`, s, { lista: ['reel', 'posteo'], ya: 'si' });
  assert.match(r.headers.get('location'), /ya=listo/);
  assert.equal(el(t).length, 2);
  assert.ok(el(t).every((c) => !('solo' in c.cuerpo.inputs) && !('rehacer' in c.cuerpo.inputs) && !('ahora' in c.cuerpo.inputs) && !('repetir' in c.cuerpo.inputs)));
});

test('que salga ya: sin casilla, o si no se pidió nada nuevo a las redes, no despierta nada', async () => {
  const t = montar();
  insertarNota(t.sqlite);
  const s = await t.sesion();
  let r = await t.post(`${NOTA}/redes`, s, { lista: ['reel'] });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=redes`);
  // Con la casilla pero sacando cosas (no se pide nada nuevo): nada.
  r = await t.post(`${NOTA}/redes`, s, { lista: [], ya: 'si' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=redes`);
  assert.equal(el(t).length, 0);
});

test('que salga ya: sin token o si GitHub falla, la nota y las redes quedan guardadas y sale en la vuelta de la próxima hora', async () => {
  const sinToken = montar({ token: null });
  insertarNota(sinToken.sqlite);
  const s1 = await sinToken.sesion();
  let r = await sinToken.post(`${NOTA}/redes`, s1, { lista: ['reel'], ya: 'si' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=redes&ya=no`);
  assert.deepEqual(JSON.parse(sinToken.fila().redes).lista, ['reel'], 'lo pedido queda guardado');
  assert.equal(JSON.parse(sinToken.fila().redes).despertada, undefined);
  assert.ok((await (await sinToken.ir(r.headers.get('location'), { cookie: s1.cookie })).text()).includes('No se pudo adelantar: sale en la vuelta de la próxima hora.'));
  for (const falla of [{ estado: 401 }, { falla: true }]) {
    const t = montar();
    Object.assign(t.gh, falla);
    insertarNota(t.sqlite);
    const s = await t.sesion();
    r = await t.post(`${NOTA}/reel`, s, { destinos: ['instagram'], fotos: ['0'], ya: 'si' });
    assert.equal(r.headers.get('location'), `${NOTA}?ok=reel-pedido&ya=no`, JSON.stringify(falla));
    assert.equal(JSON.parse(t.fila().redes).despertada, undefined, 'si no se pudo, no se anota la hora (se puede volver a probar)');
    assert.deepEqual(JSON.parse(t.fila().redes).destinos, ['instagram']);
  }
});

test('que salga ya al crear la nota: se despierta una vez al publicar, con lo pedido ya aplicado; el aviso sale en la nota', async () => {
  const t = montar();
  const s = await t.sesion();
  const id = idDe(await t.post('/panel/pedir', s, { ...NOTA_OK(), ...REDES_REEL, ya: 'si', fotos: [foto(), foto('b.jpg')], encuadre: ['centro', 'centro'] }));
  assert.equal(el(t).length, 0, 'mientras es borrador no se despierta nada');
  assert.match(await (await t.ir(`/panel/borrador/${id}`, { cookie: s.cookie })).text(), /que salga ya/);
  const r = await t.post(`/panel/borrador/${id}/publicar`, s, {});
  assert.equal(r.headers.get('location'), `/panel/nota/${id}?ok=publicada-nueva&ya=listo`);
  assert.equal(el(t).length, 1);
  assert.deepEqual(el(t)[0].cuerpo.inputs, { automatico: 'false' });
  const redes = JSON.parse(t.fila(id).redes);
  assert.deepEqual(redes.lista, ['reel']);
  assert.equal(redes.despertada, AHORA.toISOString());
  assert.ok((await (await t.ir(r.headers.get('location'), { cookie: s.cookie })).text()).includes('Listo: se está armando'));
});

// ------------------------------------------------------------------------------------------------------------ 6. «Los datos» y «Qué falta saber» editables

const FICHA_DATOS = JSON.stringify({ que: 'Choque en la esquina', quien: 'Dos autos', donde: '11 y 34', cuando: 'Anoche', faltaSaber: ['Si hubo heridos'], faltaSaberSelectivo: true });

test('datos de la nota en una nota publicada: precargados, se guardan, quedan anotados, vacío saca el renglón y el cuadro, sin el campo no se toca', async () => {
  const t = montar();
  insertarNota(t.sqlite, { ficha: FICHA_DATOS });
  const s = await t.sesion();
  const h = await (await t.ir(NOTA, { cookie: s.cookie })).text();
  assert.match(h, /name="ficha_que" value="Choque en la esquina"/);
  assert.match(h, /name="ficha_donde" value="11 y 34"/);
  assert.match(h, /id="ficha_falta" name="ficha_falta">Si hubo heridos<\/textarea>/);
  // Sin los campos: no se toca nada.
  let r = await t.post(`${NOTA}/texto`, s, TEXTO());
  assert.equal(JSON.parse(t.fila().ficha).que, 'Choque en la esquina');
  // Cambiar un dato y los puntos.
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), ficha_que: 'Choque sin heridos', ficha_quien: 'Dos autos', ficha_donde: '11 y 34', ficha_cuando: 'Anoche', ficha_falta: 'Daños en un auto\r\n\r\n  Qué pasó con el conductor  \n' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=texto`);
  const f = JSON.parse(t.fila().ficha);
  assert.equal(f.que, 'Choque sin heridos');
  assert.deepEqual(f.faltaSaber, ['Daños en un auto', 'Qué pasó con el conductor']);
  assert.equal(f.faltaSaberSelectivo, true);
  assert.deepEqual(f.correcciones.map((c) => [c.campo, c.antes, c.despues]), [['dato_que', 'Choque en la esquina', 'Choque sin heridos'], ['falta_saber', 'Si hubo heridos', 'Daños en un auto\nQué pasó con el conductor']]);
  assert.ok(t.cache.borradas.length > 0, 'se purga la caché');
  const pagina = await (await t.ir(`/nota/se-inauguro-la-nueva-sala-del-hospital-abc1234`)).text();
  assert.match(pagina, /<dd>Choque sin heridos<\/dd>/);
  assert.match(pagina, /<li>Qué pasó con el conductor<\/li>/);
  // Todo vacío: se quitan los renglones y los cuadros no se muestran.
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), ficha_que: '', ficha_quien: ' ', ficha_donde: '', ficha_cuando: '', ficha_falta: '' });
  assert.equal(r.headers.get('location'), `${NOTA}?ok=texto`);
  const v = JSON.parse(t.fila().ficha);
  assert.equal(v.que, undefined);
  assert.deepEqual(v.faltaSaber, []);
  const vacia = await (await t.ir(`/nota/se-inauguro-la-nueva-sala-del-hospital-abc1234`)).text();
  assert.ok(!vacia.includes('id="los-datos"') && !vacia.includes('id="que-falta-saber"'));
  // Límites: más de 6 puntos, un punto de más de 160 letras, un dato de más de 300.
  for (const [campos, error] of [[{ ficha_falta: 'a\nb\nc\nd\ne\nf\ng' }, 'falta-puntos'], [{ ficha_falta: 'x'.repeat(161) }, 'falta-largo'], [{ ficha_que: 'x'.repeat(301) }, 'dato-largo']]) {
    r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), ...campos });
    assert.equal(r.headers.get('location'), `${NOTA}?error=${error}`);
  }
  r = await t.post(`${NOTA}/texto`, s, { ...TEXTO(), ficha_falta: 'a\nb\nc\nd\ne\nf' });
  assert.equal(JSON.parse(t.fila().ficha).faltaSaber.length, 6, 'seis puntos entran');
});

test('datos de la nota en un borrador: se piden al crear, se precargan al seguir editando y se cambian', async () => {
  const t = montar();
  const s = await t.sesion();
  const id = idDe(await t.post('/panel/pedir', s, NOTA_OK({ ficha_que: 'Inauguración', ficha_cuando: 'El lunes', ficha_falta: 'Cuánto costó\nQuién pagó' })));
  let f = JSON.parse(t.fila(id).ficha);
  assert.equal(f.que, 'Inauguración');
  assert.equal(f.quien, undefined);
  assert.deepEqual(f.faltaSaber, ['Cuánto costó', 'Quién pagó']);
  const editar = await (await t.ir(`/panel/borrador/${id}/editar`, { cookie: s.cookie })).text();
  assert.match(editar, /name="ficha_que" value="Inauguración"/);
  assert.match(editar, /id="ficha_falta" name="ficha_falta">Cuánto costó\nQuién pagó<\/textarea>/);
  await t.post(`/panel/borrador/${id}/editar`, s, NOTA_OK({ ficha_que: 'Otra cosa', ficha_cuando: '', ficha_falta: 'Un solo punto' }));
  f = JSON.parse(t.fila(id).ficha);
  assert.equal(f.que, 'Otra cosa');
  assert.equal(f.cuando, undefined);
  assert.deepEqual(f.faltaSaber, ['Un solo punto']);
  const mal = await t.post(`/panel/borrador/${id}/editar`, s, NOTA_OK({ ficha_falta: 'a\nb\nc\nd\ne\nf\ng' }));
  assert.match(await mal.text(), /hasta 6 puntos/);
  assert.deepEqual(JSON.parse(t.fila(id).ficha).faltaSaber, ['Un solo punto']);
});

// ------------------------------------------------------------------------------------------------------------ 7. Fotos verticales en el cuerpo

test('fotos del cuerpo (las marcadas «entera»; desde el 3/12 las demás van 16:9): dos o más verticales juntas van de a dos en una grilla; una sola vertical queda centrada y más grande; las horizontales como siempre', async () => {
  const { figurasAgrupadas, esVertical } = await import('./vistas/nota.mjs');
  const V = (n) => ({ url: `https://radarbalcarce.com/fotos-notas/v${n}.jpg`, alt: `v${n}`, leyenda: `Epígrafe ${n}`, ancho: 720, alto: 1280, entera: true });
  const H = { url: 'https://radarbalcarce.com/fotos-notas/h.jpg', alt: 'h', ancho: 1200, alto: 800, entera: true };
  assert.match(figurasAgrupadas([{ ...V(1), entera: false }])[0], /^<figure class="f169"><img/, 'sin marcar entera, una vertical se recorta 16:9');
  assert.match(figurasAgrupadas([{ ...V(1), entera: false, foco: 'arriba' }])[0], /object-position:center top/);
  assert.equal(esVertical(V(1)), true);
  assert.equal(esVertical(H), false);
  assert.equal(esVertical({ ancho: 1200, alto: 1490 }), false, 'una lámina casi cuadrada no es una foto vertical');
  assert.equal(esVertical({ url: 'x' }), false, 'sin medidas no se sabe: lo resuelve el navegador');
  assert.equal(esVertical({ ...V(1), principal: true }), false, 'la portada no se toca');
  const dos = figurasAgrupadas([V(1), V(2)]);
  assert.equal(dos.length, 1);
  assert.match(dos[0], /^<div class="fotos-par"><figure class="vert">.*Epígrafe 1.*<\/figure><figure class="vert">.*Epígrafe 2.*<\/figure><\/div>$/);
  const sola = figurasAgrupadas([V(1)]);
  assert.match(sola[0], /^<figure class="vert">/);
  assert.ok(!sola[0].includes('fotos-par'));
  const mezcla = figurasAgrupadas([H, V(1), V(2), V(3), H]);
  assert.equal(mezcla.length, 3);
  assert.match(mezcla[0], /^<figure><img/);
  assert.equal((mezcla[1].match(/<figure class="vert">/g) || []).length, 3, 'tres seguidas: una grilla de dos columnas, la última sola al medio');
  assert.match(mezcla[2], /^<figure><img/);
  // En la página: las dos verticales caen en el mismo lugar y salen juntas; con medidas no hace falta el guion del navegador.
  const t = montar();
  insertarNota(t.sqlite, { id: 'vert123' });
  t.sqlite.prepare('INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra) VALUES (?, ?, ?, ?, ?)').run('vert123', 'choque', '2026-11-02T20:00:00.000Z', 'redaccion', JSON.stringify({ fotosEnCuerpo: [{ ...V(1), despuesDe: 1 }, { ...V(2), despuesDe: 1 }] }));
  const h = await (await t.ir('/nota/choque-vert123')).text();
  assert.equal((h.match(/<div class="fotos-par">/g) || []).length, 1);
  assert.ok(!h.includes('GUION') && !h.includes("querySelector('article .cuerpo')"), 'con medidas guardadas no se agrega el guion');
  // Sin medidas: sale el guion que las detecta en el navegador.
  t.sqlite.prepare('UPDATE sitio_notas SET extra = ? WHERE id = ?').run(JSON.stringify({ fotosEnCuerpo: [{ url: V(1).url, despuesDe: 1, entera: true }, { url: V(2).url, despuesDe: 1, entera: true }] }), 'vert123');
  const sin = await (await t.ir('/nota/choque-vert123?x=1')).text();
  assert.ok(sin.includes("querySelector('article .cuerpo')") && !sin.includes('fotos-par">'));
});

test('el CSS de las fotos del cuerpo: vertical sola al 60 % (100 % en celular), grilla de dos columnas, alto contenido', async () => {
  const { ESTILOS } = await import('./vistas/base.mjs');
  const css = String(ESTILOS);
  assert.match(css, /\.cuerpo figure\.vert\{width:60%/);
  assert.match(css, /\.cuerpo figure\.vert img\{max-height:80vh/);
  assert.match(css, /\.fotos-par\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media \(max-width:600px\)\{\.cuerpo figure\.vert\{width:100%\}/);
  assert.match(css, /object-fit:contain/);
});

test('modo entrevista: un párrafo que es entero una pregunta va destacado, una pregunta en medio de un párrafo no', async () => {
  const { paginaDeNota } = await import('./vistas/nota.mjs');
  const n = { id: 'abc1234', titulo: 'Entrevista', bajada: 'b', seccion: 'Balcarce', firma: 'Hernán Accomo', publicada_en: '2026-12-03T12:00:00Z', creada: '2026-12-03T12:00:00Z', slug: 'entrevista',
    cuerpo: JSON.stringify(['Intro.', '¿Cómo viene la campaña?', 'Este año hay diseño nuevo. ¿Cómo surgió?', 'Viene muy bien. ¿Y el año que viene? Veremos.']), ficha: '{}' };
  const html = String(paginaDeNota(n, { indexar: true }).html ?? paginaDeNota(n, { indexar: true }));
  assert.match(html, /<p class="pregunta"><strong>¿Cómo viene la campaña\?<\/strong><\/p>/);
  assert.match(html, /pregunta"><strong>Este año hay diseño nuevo/);
  assert.doesNotMatch(html, /pregunta"><strong>Viene muy bien/);
});

test('fotos intercaladas (3/12): cada foto en un hueco distinto entre párrafos, en orden; sólo se juntan si hay más fotos que párrafos', async () => {
  const { repartirFotos } = await import('./vistas/nota.mjs');
  const lugares = (nf, np) => repartirFotos(Array.from({ length: nf }, (_, i) => ({ i })), np).map((f) => f.despuesDe);
  assert.deepEqual(lugares(2, 2), [1, 2], 'nota corta de dos párrafos: una foto después de cada uno (el choque de 11 y 24)');
  assert.deepEqual(lugares(2, 6), [2, 4]);
  assert.deepEqual(lugares(3, 3), [1, 2, 3]);
  assert.deepEqual(lugares(1, 5), [3]);
  assert.deepEqual(lugares(3, 1), [1, 1, 1], 'más fotos que párrafos: van juntas');
  const l = lugares(5, 3);
  assert.ok(l.every((x, k) => k === 0 || x >= l[k - 1]) && l.at(-1) === 3, 'siempre en orden y nunca después del último párrafo');
  // Entrevista: la foto nunca queda entre la pregunta y su respuesta (Lobo de Ruta, 3/12).
  const ent = ['Intro.', '¿Primera pregunta?', 'Respuesta uno.', '¿Segunda pregunta?', 'Respuesta dos.', '¿Tercera?', 'Respuesta tres.'];
  const en = repartirFotos([{ i: 0 }, { i: 1 }, { i: 2 }], ent.length, ent).map((f) => f.despuesDe);
  assert.ok(en.every((d) => !ent[d - 1].endsWith('?')), `ninguna foto después de una pregunta: ${en}`);
});
