// Pruebas del reel viral desde el bot (27/11/2026): sin red, sin Telegram, sin GitHub. Base SQLite, R2 y KV de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir } from './worker.mjs';
import { esPedidoViral, botonesDelViral, procesarViral, mensajeDelAviso, hayEsperaViral, botonesDeSonido, codigoDeSonido, estadoDeSonido } from './viral.mjs';
import { AYUDA } from './administrar.mjs';
import { baseConViral, r2Falso, githubFalso } from '../../redes/viral/ayuda-pruebas.mjs';
import { anotarAviso, leerPedido } from '../../redes/viral/pedidos.mjs';

const AHORA = new Date('2026-11-27T15:00:00.000Z');
const DUENO = { chat: 1, nombre: 'Hernán', desde: AHORA.toISOString() };

function kvFalso() {
  const m = new Map();
  return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
}

function botDePrueba({ token = 'tok' } = {}) {
  const { sqlite, db } = baseConViral();
  const gh = githubFalso();
  const enviados = [];
  const dep = {
    db, kv: kvFalso(), render: r2Falso(), fotos: r2Falso(), githubToken: token, fetch: gh.fetchFn, ahora: () => AHORA,
    enviar: async (texto, op = {}) => { enviados.push({ texto, botones: op.botones ?? null }); },
    responderBoton: async () => {}, quitarBotones: async () => {},
    descargar: async () => ({ bytes: new Uint8Array([1, 2, 3]) }),
  };
  return { sqlite, gh, enviados, dep };
}

const mensaje = (extra) => ({ message: { chat: { id: 1 }, from: { first_name: 'H' }, ...extra } });
const boton = (data) => ({ callback_query: { id: 'c1', data, message: { chat: { id: 1 }, message_id: 9 } } });

test('decidir: «viral <link>», un video y los botones vr: van al viral; un botón de otro chat no', () => {
  assert.equal(decidir(mensaje({ text: 'viral https://x.com/a/status/1' }), DUENO, AHORA).accion, 'viral');
  assert.equal(decidir(mensaje({ text: '/viral https://x.com/a/status/1' }), DUENO, AHORA).accion, 'viral');
  assert.equal(decidir(mensaje({ video: { file_id: 'f', file_size: 10 } }), DUENO, AHORA).accion, 'viral');
  assert.equal(decidir(mensaje({ document: { file_id: 'f', mime_type: 'video/mp4' } }), DUENO, AHORA).accion, 'viral');
  assert.equal(decidir(mensaje({ text: 'una viralización de algo' }), DUENO, AHORA).accion, 'nota', '«viralización» no es el comando');
  assert.equal(decidir(boton('vr:pub:viral-20261127-1200-abc123'), DUENO, AHORA).accion, 'viral');
  assert.deepEqual(decidir({ callback_query: { data: 'vr:pub:x', message: { chat: { id: 666 } } } }, DUENO, AHORA), {});
  assert.ok(!esPedidoViral({ photo: [{}] }));
  assert.match(AYUDA, /viral/);
});

test('los botones: Solo el reel (primero), Publicar, Otro corte, Recortar logo (si no está recortado), Con locutora, Enlazar a otra nota, Descartar; todos caben en 64 bytes', () => {
  const id = 'viral-20261127-1200-abc123';
  const todos = botonesDelViral(id).flat();
  assert.deepEqual(todos.map((b) => b.callback_data.split(':')[1]), ['solo', 'pub', 'corte', 'rec', 'son', 'sn', 'des']);
  assert.ok(todos.every((b) => Buffer.byteLength(`${b.callback_data}:3`) <= 64));
  assert.ok(!botonesDelViral(id, { recorte: 'centro' }).flat().some((b) => /rec:/.test(b.callback_data)));
  assert.ok(!botonesDelViral(id, { conNota: false }).flat().some((b) => /sn:/.test(b.callback_data)));
});

test('«viral <link> tramo recortar»: lanza el workflow; sin token avisa qué falta; sin link explica cómo pedirlo', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1 1:10-1:40 recortar' }));
  assert.match(b.enviados[0].texto, /Pedido el viral/);
  assert.deepEqual([b.gh.llamadas[0].cuerpo.inputs.tramo, b.gh.llamadas[0].cuerpo.inputs.recorte], ['1:10-1:40', 'centro']);
  await procesarViral(b.dep, mensaje({ text: 'viral' }));
  assert.match(b.enviados[1].texto, /mandame «viral» y el link/);
  const sin = botDePrueba({ token: null });
  await procesarViral(sin.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  assert.match(sin.enviados[0].texto, /GITHUB_TOKEN_ACCIONES/);
});

test('un video adjunto va a R2 (subidos/) y al workflow con archivo_r2; más de 20 MB no se baja', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ video: { file_id: 'f', file_size: 1000 }, caption: 'sin nota' }));
  const clave = [...b.dep.render.m.keys()].find((k) => k.startsWith('subidos/'));
  assert.ok(clave);
  assert.equal(b.gh.llamadas[0].cuerpo.inputs.archivo_r2, clave);
  assert.equal(b.gh.llamadas[0].cuerpo.inputs.hacer_nota, 'no');
  await procesarViral(b.dep, mensaje({ video: { file_id: 'g', file_size: 30 * 1024 * 1024 } }));
  assert.match(b.enviados.at(-1).texto, /más de 20 MB/);
  assert.equal(b.gh.llamadas.length, 1);
});

test('«Solo el reel (sin nota)»: pide el texto, si viene corto lo vuelve a pedir, y con título y frase publica el reel sin nota', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
  await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, estado: 'listo', recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30, tapa: 'opcion-1-tapa.jpg' }] }));
  await anotarAviso(b.dep.db, { id, estado: 'listo' }, AHORA);
  await procesarViral(b.dep, boton(`vr:solo:${id}`));
  assert.match(b.enviados.at(-1).texto, /texto del posteo/);
  await procesarViral(b.dep, mensaje({ text: 'Una sola frase' }));
  assert.match(b.enviados.at(-1).texto, /de nuevo/);
  assert.ok(await hayEsperaViral(b.dep.kv), 'sigue esperando el texto');
  await procesarViral(b.dep, mensaje({ text: 'Tormenta sobre el cerro El Triunfo\nAsí se vio desde la ruta 55 esta tarde.' }));
  assert.match(b.enviados.at(-1).texto, /sin nota/);
  const pub = b.gh.llamadas.find((l) => /reel-a-mano/.test(l.url));
  assert.equal(pub.cuerpo.inputs.desde_r2, `viral/${id}`);
  const pieza = JSON.parse(await (await b.dep.render.get(`viral/${id}/pieza.json`)).text());
  assert.equal(pieza.sinNota, true);
  assert.equal(pieza.nombre, 'Tormenta sobre el cerro El Triunfo');
});

test('el aviso del workflow trae los botones; «Recortar logo» y «Otro corte» piden un hijo; «Con locutora» pide el guion; «Descartar» no publica', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
  await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
  await anotarAviso(b.dep.db, { id, estado: 'listo' }, AHORA);
  const aviso = await mensajeDelAviso(b.dep, { id, estado: 'listo', texto: 'Viral listo.' });
  assert.ok(aviso.botones.flat().some((x) => x.callback_data === `vr:rec:${id}`));
  await procesarViral(b.dep, boton(`vr:rec:${id}`));
  assert.equal(b.gh.llamadas[1].cuerpo.inputs.recorte, 'centro');
  assert.equal(b.gh.llamadas[1].cuerpo.inputs.archivo_r2, `viral/${id}/original.mp4`);
  await procesarViral(b.dep, boton(`vr:corte:${id}`));
  assert.ok(await hayEsperaViral(b.dep.kv));
  await procesarViral(b.dep, mensaje({ text: '0:30-1:00' }));
  assert.equal(b.gh.llamadas[2].cuerpo.inputs.tramo, '0:30-1:00');
  assert.ok(!(await hayEsperaViral(b.dep.kv)));
  await procesarViral(b.dep, boton(`vr:loc:${id}`));
  assert.match(b.enviados.at(-1).texto, /guion/);
  await procesarViral(b.dep, mensaje({ text: 'locutor: Boca salió campeón y lo festejó en la Bombonera.' }));
  assert.deepEqual([b.gh.llamadas[3].cuerpo.inputs.voz, b.gh.llamadas[3].cuerpo.inputs.guion], ['locutor', 'Boca salió campeón y lo festejó en la Bombonera.']);
  await procesarViral(b.dep, boton(`vr:des:${id}`));
  assert.equal((await leerPedido(b.dep.db, id)).estado, 'descartado');
  assert.ok(!b.gh.llamadas.some((l) => /reel-a-mano/.test(l.url)), 'nada se publicó');
});

test('«Música / sonido» (10/12/2026): muestra el menú (todo cabe en 64 bytes) y cada botón pide un hijo con ese audio, heredado por los cortes siguientes', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
  assert.equal(b.gh.llamadas[0].cuerpo.inputs.recorte, 'no', 'con el sonido original, el recorte va solo');
  await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
  await anotarAviso(b.dep.db, { id, estado: 'listo' }, AHORA);
  assert.ok(botonesDeSonido(id).flat().every((x) => Buffer.byteLength(x.callback_data) <= 64));
  await procesarViral(b.dep, boton(`vr:son:${id}`));
  assert.match(b.enviados.at(-1).texto, /Sonido y voz/);
  await procesarViral(b.dep, boton(`vr:au:${id}:1:+campo`));
  const hijo = b.gh.llamadas.at(-1).cuerpo.inputs;
  assert.equal(hijo.recorte, 'no|audio=original+campo-1');
  assert.equal(hijo.tramo, '10-40');
  assert.equal(hijo.archivo_r2, `viral/${id}/original.mp4`);
  await procesarViral(b.dep, boton(`vr:au:${id}:1:energia`));
  assert.equal(b.gh.llamadas.at(-1).cuerpo.inputs.recorte, 'no|audio=energia-1');
  assert.equal((await leerPedido(b.dep.db, b.gh.llamadas.at(-1).cuerpo.inputs.pedido)).audio, 'energia-1');
});

test('«Sonido y voz» (10/12/2026): el menú tiene las tres preguntas, el código viaja en el botón y cada toque cambia sólo los botones', async () => {
  const b = botDePrueba();
  const editados = [];
  b.dep.editarBotones = async (mid, botones) => { editados.push({ mid, botones }); };
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
  await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
  const menu = botonesDeSonido(id, 1);
  assert.equal(menu.length, 5, 'cuatro filas de preguntas y la de armar');
  assert.ok(menu.flat().every((x) => Buffer.byteLength(x.callback_data) <= 64));
  assert.match(menu[0][0].text, /^✅ .*Con el sonido del video/);
  assert.match(menu[3].map((x) => x.text).join('|'), /✅ Sin voz|.*Locutora|.*Locutor/);
  assert.deepEqual(estadoDeSonido('13a'), { original: true, musica: 'campo', voz: 'locutora' });
  assert.equal(estadoDeSonido('9xx'), null);
  await procesarViral(b.dep, boton(`vr:son:${id}`));
  assert.match(b.enviados.at(-1).texto, /Sonido del video: sí · Música: ninguna · Voz: ninguna/);
  await procesarViral(b.dep, boton(`vr:sd:${id}:1:${codigoDeSonido({ original: false, musica: 'energia', voz: 'locutor' })}`));
  assert.equal(editados.length, 1);
  assert.match(editados[0].botones[0][1].text, /^✅ .*Sin el sonido/);
  assert.equal(b.gh.llamadas.length, 1, 'tocar una opción no arma nada');
});

test('las combinaciones: original sí/no × música ninguna/categoría × voz ninguna/locutora/locutor llegan al workflow tal cual', async () => {
  const hijos = [];
  const casos = [];
  for (const original of [true, false]) for (const musica of [null, 'calma', 'energia']) for (const voz of [null, 'locutora', 'locutor']) casos.push({ original, musica, voz });
  assert.equal(casos.length, 18);
  for (const c of casos) {
    const b = botDePrueba();
    await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
    const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
    await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
    await procesarViral(b.dep, boton(`vr:sg:${id}:1:${codigoDeSonido(c)}`));
    if (c.voz) {
      assert.ok(await hayEsperaViral(b.dep.kv), 'con voz pide el guion');
      assert.equal(b.gh.llamadas.length, 1);
      await procesarViral(b.dep, mensaje({ text: 'Boca salió campeón y lo festejó en la Bombonera.' }));
    } else assert.ok(!(await hayEsperaViral(b.dep.kv)));
    const i = b.gh.llamadas.at(-1).cuerpo.inputs;
    assert.equal(i.voz, c.voz ?? 'no', JSON.stringify(c));
    assert.equal(i.guion, c.voz ? 'Boca salió campeón y lo festejó en la Bombonera.' : '');
    const audio = c.musica ? (c.original ? `original+${c.musica}-1` : `${c.musica}-1`) : c.original ? 'original' : 'no';
    assert.equal(i.recorte, audio === 'original' ? 'no' : `no|audio=${audio}`, JSON.stringify(c));
    hijos.push(c);
  }
  assert.equal(hijos.length, 18);
});

test('quitar la voz de un pedido que la tenía, y repetir la misma voz sin pedir el guion', async () => {
  const b = botDePrueba();
  await procesarViral(b.dep, mensaje({ text: 'viral https://x.com/a/status/1' }));
  const id = b.gh.llamadas[0].cuerpo.inputs.pedido;
  await b.dep.render.put(`viral/${id}/resumen.json`, JSON.stringify({ id, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
  await procesarViral(b.dep, boton(`vr:sg:${id}:1:10a`));
  await procesarViral(b.dep, mensaje({ text: 'Boca salió campeón y lo festejó en la Bombonera.' }));
  const conVoz = b.gh.llamadas.at(-1).cuerpo.inputs.pedido;
  await b.dep.render.put(`viral/${conVoz}/resumen.json`, JSON.stringify({ id: conVoz, original: `viral/${id}/original.mp4`, recorte: 'no', opciones: [{ n: 1, desde: 10, hasta: 40, duracion: 30 }] }));
  await procesarViral(b.dep, boton(`vr:sg:${conVoz}:1:12a`)); // la misma voz, ahora con música: repite el guion
  assert.ok(!(await hayEsperaViral(b.dep.kv)));
  const igual = b.gh.llamadas.at(-1).cuerpo.inputs;
  assert.deepEqual([igual.voz, igual.guion, igual.recorte], ['locutora', 'Boca salió campeón y lo festejó en la Bombonera.', 'no|audio=original+emotivo-1']);
  await procesarViral(b.dep, boton(`vr:sg:${conVoz}:1:10n`)); // sin voz
  const sin = b.gh.llamadas.at(-1).cuerpo.inputs;
  assert.deepEqual([sin.voz, sin.guion], ['no', '']);
});
