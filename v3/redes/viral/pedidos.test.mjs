// Pruebas de los pedidos de reel viral (bot y panel, 27/11/2026): sin red, sin GitHub, sin IA ni voz. La base es SQLite en memoria con las tablas de verdad; R2 y GitHub son de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { baseConViral, r2Falso, githubFalso } from './ayuda-pruebas.mjs';
import {
  leerPedidoEscrito, entradasDelViral, pedirViral, derivarViral, publicarViral, descartarViral, sinNotaViral, anotarAviso, leerPedido, piezaDelViral, hashtagDeSeccion,
  nuevoIdDeViral, tramoDelTexto, guionValido, ID_DE_PEDIDO,
  recorteConAudio, separarRecorteYAudio,
} from './pedidos.mjs';
import { leerRecorte, filtroDeRecorte } from './recorte.mjs';
import { leerPieza, textosDeLaPieza, bajarPiezaDeR2, revisarViral } from '../piezas/publicar-reel-a-mano.mjs';

const AHORA = new Date('2026-11-27T15:00:00.000Z');
const RESUMEN = (id, extra = {}) => ({
  estado: 'listo', id, original: `viral/${id}/original.mp4`, recorte: 'no', voz: null, datos: { titulo: 'Boca campeón', autor: 'Boca Juniors' },
  opciones: [{ n: 1, desde: 12.3, hasta: 42.1, duracion: 30.8, video: 'opcion-1.mp4', tapa: 'opcion-1-tapa.jpg', foto: 'opcion-1-foto.jpg' }, { n: 2, desde: 60, hasta: 90, duracion: 31, video: 'opcion-2.mp4', tapa: 'opcion-2-tapa.jpg', foto: 'opcion-2-foto.jpg' }],
  avisos: [], ...extra,
});
const NOTA = (extra = {}) => ({
  estado: 'borrador', titulo: 'Boca salió campeón y lo festejó con su gente', bajada: 'El equipo ganó la final y dio la vuelta en la Bombonera.', seccion: 'Fútbol',
  parrafos: ['Boca ganó la final del torneo.', 'Los jugadores festejaron con los hinchas.'], enDosLineas: 'Boca campeón.', ficha: { que: 'final' }, firma: 'Radar Balcarce',
  fuentes: [{ medio: 'Boca Juniors', url: 'https://x.com/BocaJrsOficial/status/1' }], verificacion: { marcadas: [] }, pedidos: 2, ...extra,
});

function montar({ token = 'tok', estadoGithub = 204 } = {}) {
  const { sqlite, db } = baseConViral();
  const render = r2Falso();
  const fotos = r2Falso();
  const gh = githubFalso(estadoGithub);
  const ctx = { db, render, fotos, token, fetchFn: gh.fetchFn, ahora: AHORA, origen: 'bot', por: 'Hernán (Telegram)' };
  return { sqlite, db, render, fotos, gh, ctx };
}

async function pedidoListo(t, extraResumen = {}, nota = NOTA()) {
  const r = await pedirViral(t.ctx, { link: 'https://x.com/BocaJrsOficial/status/1', hacerNota: true });
  assert.ok(r.ok, JSON.stringify(r));
  await t.render.put(`viral/${r.id}/resumen.json`, JSON.stringify(RESUMEN(r.id, extraResumen)));
  if (nota) await t.render.put(`viral/${r.id}/nota.json`, JSON.stringify(nota));
  for (const n of [1, 2]) for (const a of [`opcion-${n}.mp4`, `opcion-${n}-tapa.jpg`, `opcion-${n}-foto.jpg`]) await t.render.put(`viral/${r.id}/${a}`, 'X');
  await anotarAviso(t.db, { id: r.id, estado: 'listo' }, AHORA);
  return r.id;
}

// ------------------------------------------------------------------------------------------------------------ leer lo escrito

test('leerPedidoEscrito: link, tramo, sin nota por defecto, «con nota», «recortar» y recorte a mano', () => {
  assert.deepEqual(leerPedidoEscrito('viral https://x.com/a/status/1 1:10-1:40'), { link: 'https://x.com/a/status/1', tramo: '1:10-1:40', hacerNota: false, recorte: 'no', forzar: false, audio: 'original' });
  const b = leerPedidoEscrito('/viral https://youtu.be/abc 70-100 sin nota recortar');
  assert.equal(b.tramo, '70-100');
  assert.equal(b.hacerNota, false);
  assert.equal(leerPedidoEscrito('viral https://x.com/a con nota').hacerNota, true);
  assert.equal(b.recorte, 'centro');
  assert.equal(leerPedidoEscrito('viral https://x.com/a recorte 580:540:150:0').recorte, '580:540:150:0');
  assert.equal(leerPedidoEscrito('viral https://x.com/a recorte 580:540:150:0').tramo, null, 'el recorte a mano no se confunde con un tramo');
  assert.equal(leerPedidoEscrito('viral sin link').link, null);
  assert.equal(tramoDelTexto('0:10 a 0:40'), '0:10-0:40');
  assert.equal(tramoDelTexto('el gol'), null);
  assert.equal(leerPedidoEscrito('viral https://x.com/a completo').tramo, 'completo', '«completo»: el video entero, sin cortar');
  assert.ok(guionValido('Boca salió campeón en la Bombonera.'));
  assert.ok(!guionValido('muy corto'));
  assert.match(nuevoIdDeViral(AHORA), /^viral-20261127-1200-[a-z0-9]{6}$/);
  assert.ok(ID_DE_PEDIDO.test(nuevoIdDeViral(AHORA)));
});

test('el recorte: «centro» saca las esquinas (cuadrado si es horizontal, 4:5 si es vertical), a mano con ancho:alto:x:y, y lo raro se rechaza', () => {
  assert.equal(leerRecorte('').recorte, 'no');
  assert.equal(leerRecorte('centro').recorte, 'centro');
  assert.equal(leerRecorte('580:540:150:0').recorte, '580:540:150:0');
  assert.match(leerRecorte('arriba').error, /centro/);
  assert.match(leerRecorte('50:50:0:0').error, /chico/);
  assert.equal(filtroDeRecorte('no'), '');
  assert.equal(filtroDeRecorte('580:540:150:0'), 'crop=580:540:150:0');
  const c = filtroDeRecorte('centro');
  assert.match(c, /^crop=w='if\(gte\(iw,ih\),ih,iw\)':h='if\(gte\(iw,ih\),ih,min\(ih,trunc\(iw\*5\/4\)\)\)'$/);
  assert.throws(() => filtroDeRecorte('x;rm -rf'), /centro/);
});

// ------------------------------------------------------------------------------------------------------------ pedir

test('pedir: anota el pedido y lanza el workflow con el id, el recorte, la voz y el guion; sin token no lanza ni anota nada', async () => {
  const t = montar();
  const r = await pedirViral(t.ctx, { link: 'https://x.com/a/status/1', tramo: '1:10-1:40', hacerNota: false, recorte: 'centro' });
  assert.ok(r.ok);
  const [l] = t.gh.llamadas;
  assert.match(l.url, /actions\/workflows\/v3-viral-desde-link\.yml\/dispatches$/);
  assert.equal(l.auth, 'Bearer tok');
  assert.deepEqual(l.cuerpo.inputs, { link: 'https://x.com/a/status/1', tramo: '1:10-1:40', hacer_nota: 'no', archivo_r2: '', forzar: 'no', pedido: r.id, recorte: 'centro', voz: 'no', guion: '' });
  assert.ok(Object.keys(l.cuerpo.inputs).length <= 10, 'GitHub acepta como mucho 10 entradas');
  const p = await leerPedido(t.db, r.id);
  assert.equal(p.estado, 'armando');
  assert.equal(p.recorte, 'centro');
  const sin = montar({ token: null });
  assert.match((await pedirViral(sin.ctx, { link: 'https://x.com/a' })).error, /GITHUB_TOKEN_ACCIONES/);
  assert.equal(sin.sqlite.prepare('SELECT COUNT(*) AS c FROM virales').get().c, 0);
  assert.match((await pedirViral(t.ctx, { link: 'https://x.com/a', voz: 'locutora', guion: 'corto' })).error, /guion/);
  const caido = montar({ estadoGithub: 401 });
  const e = await pedirViral(caido.ctx, { link: 'https://x.com/a' });
  assert.match(e.error, /401/);
  assert.equal(caido.sqlite.prepare('SELECT estado FROM virales').get().estado, 'error');
});

test('derivar: otro corte, recortar logo y con locutora salen del MISMO original en R2, como pedidos hijos que heredan lo elegido', async () => {
  const t = montar();
  const id = await pedidoListo(t);
  t.gh.llamadas.length = 0;
  const corte = await derivarViral(t.ctx, id, { que: 'corte', tramo: '0:30 a 1:00' });
  assert.ok(corte.ok);
  assert.deepEqual([t.gh.llamadas[0].cuerpo.inputs.archivo_r2, t.gh.llamadas[0].cuerpo.inputs.tramo, t.gh.llamadas[0].cuerpo.inputs.hacer_nota, t.gh.llamadas[0].cuerpo.inputs.link], [`viral/${id}/original.mp4`, '0:30-1:00', 'no', '']);
  assert.equal((await leerPedido(t.db, corte.id)).padre, id);
  const rec = await derivarViral(t.ctx, id, { que: 'recorte', n: 2, recorte: 'centro' });
  assert.deepEqual([t.gh.llamadas[1].cuerpo.inputs.tramo, t.gh.llamadas[1].cuerpo.inputs.recorte], ['60-90', 'centro']);
  assert.ok(rec.ok);
  const loc = await derivarViral(t.ctx, id, { que: 'locutora', n: 1, voz: 'locutor', guion: 'Boca salió campeón y lo festejó con su gente en la Bombonera.' });
  assert.ok(loc.ok);
  assert.deepEqual([t.gh.llamadas[2].cuerpo.inputs.tramo, t.gh.llamadas[2].cuerpo.inputs.voz], ['12-43', 'locutor']);
  assert.match((await derivarViral(t.ctx, id, { que: 'corte', tramo: 'el gol' })).error, /1:10-1:40/);
  assert.match((await derivarViral(t.ctx, 'viral-20261127-1200-nohay1', { que: 'corte', tramo: '1-30' })).error, /No encuentro/);
});

// ------------------------------------------------------------------------------------------------------------ publicar

test('publicar con la nota: la nota sale con la foto limpia del video (crédito de quién lo subió), la ficha del reel va a R2 y se lanza el reel a mano con desde_r2', async () => {
  const t = montar();
  const id = await pedidoListo(t);
  t.gh.llamadas.length = 0;
  const r = await publicarViral(t.ctx, id, { n: 2, modo: 'nota-publicada' });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.estado, 'publicando');
  const fila = t.sqlite.prepare('SELECT * FROM notas WHERE id = ?').get(r.notaId);
  assert.equal(fila.estado, 'publicada');
  assert.equal(fila.origen, 'redaccion');
  assert.equal(fila.firma, 'Radar Balcarce');
  const [foto] = JSON.parse(fila.foto);
  assert.equal(foto.url, `https://radarbalcarce.com/fotos-notas/viral-${r.notaId}.jpg`);
  assert.equal(foto.credito, 'Captura del video de Boca Juniors');
  assert.ok(t.fotos.m.has(`fotos-notas/viral-${r.notaId}.jpg`), 'la foto de la nota es el cuadro limpio (opcion-2-foto.jpg), copiado al depósito del sitio');
  assert.ok(t.sqlite.prepare('SELECT 1 FROM sitio_notas WHERE id = ?').get(r.notaId));
  const pieza = JSON.parse(await (await t.render.get(`viral/${id}/pieza.json`)).text());
  assert.equal(pieza.video, 'opcion-2.mp4');
  assert.equal(pieza.hashtag, 'Futbol');
  assert.deepEqual(pieza.historias, []);
  assert.equal(pieza.historiaDeVideo, false);
  assert.equal(pieza.nota.url, `https://radarbalcarce.com/nota/${fila.slug}-${r.notaId}`);
  const [l] = t.gh.llamadas;
  assert.match(l.url, /v3-reel-a-mano\.yml/);
  assert.deepEqual(l.cuerpo.inputs, { publicar: 'si', pieza: id, desde_r2: `viral/${id}` });
  const p = await leerPedido(t.db, id);
  assert.deepEqual([p.estado, p.opcion, p.notaId], ['publicando', 2, r.notaId]);
  assert.match((await publicarViral(t.ctx, id, { n: 2 })).error, /Publicándose/, 'no se publica dos veces');
});

test('la ficha del reel pasa las reglas del reel a mano: leerPieza, sin aviso de IA ni créditos en los textos, y las reglas de los virales', async () => {
  const t = montar();
  const id = await pedidoListo(t, { voz: 'locutora', guion: 'Boca campeón.' });
  const r = await publicarViral(t.ctx, id, { n: 1, modo: 'nota-publicada' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'viral-r2-'));
  const leer = async (k) => { const o = await t.render.get(k); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
  const carpeta = await bajarPiezaDeR2({ prefijo: `viral/${id}`, r2: { leer }, destino: dir });
  const def = leerPieza(carpeta);
  assert.equal(def.voz, 'locutora');
  assert.equal(def.nota.id, r.notaId);
  const textos = textosDeLaPieza(def);
  for (const red of ['facebook', 'instagram', 'tiktok', 'youtube', 'x']) {
    assert.doesNotMatch(textos[red], /Voz generada con inteligencia artificial|Foto:/, red);
    assert.match(textos[red], /Boca salió campeón|Boca campeón\./, red); // título de la nota o el guion de la locutora, según la red
    assert.match(textos[red], /#Futbol/, red);
  }
  assert.throws(() => revisarViral({ ...def, historias: ['a.png'] }, id), /sin historia/);
  assert.throws(() => revisarViral({ ...def, origen: undefined }, id), /origen/);
  await assert.rejects(bajarPiezaDeR2({ prefijo: '../secreto', r2: { leer }, destino: dir }), /no es una carpeta de viral/);
  await assert.rejects(bajarPiezaDeR2({ prefijo: `viral/${id}`, r2: null, destino: dir }), /claves de R2/);
});

test('solo el reel, sin nota (dic 2026): no crea nota, pide el texto, y la ficha pasa todas las reglas del reel a mano sin enlace a nota', async () => {
  const t = montar();
  const id = await pedidoListo(t);
  assert.match((await publicarViral(t.ctx, id, { n: 1, modo: 'solo-reel', texto: 'corto' })).error, /texto del posteo/);
  assert.match((await publicarViral(t.ctx, id, { n: 1, modo: 'solo-reel', texto: 'Una sola frase sin cuerpo' })).error, /dos frases/);
  const r = await publicarViral(t.ctx, id, { n: 1, modo: 'solo-reel', texto: 'Así se vivió el festejo en la plaza San Martín.\nUn domingo distinto en Balcarce.' });
  assert.equal(r.ok, true);
  assert.match(r.texto, /sin nota/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'viral-r2-'));
  const leer = async (k) => { const o = await t.render.get(k); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
  const def = leerPieza(await bajarPiezaDeR2({ prefijo: `viral/${id}`, r2: { leer }, destino: dir }));
  assert.equal(def.sinNota, true);
  assert.equal(def.nota, undefined);
  assert.equal(def.nombre, 'Así se vivió el festejo en la plaza San Martín.');
  const textos = textosDeLaPieza(def);
  for (const red of ['facebook', 'instagram', 'tiktok', 'youtube', 'x']) {
    assert.match(textos[red], /festejo en la plaza/, red);
    assert.doesNotMatch(textos[red], /La nota completa|radarbalcarce\.com\/nota\//, red);
  }
  assert.equal(t.db.notas?.length ?? 0, 0);
});

test('nota en borrador (o con frases marcadas): queda en borrador y el reel espera; publicada la nota, «Publicar» lanza el reel', async () => {
  const t = montar();
  const id = await pedidoListo(t);
  const r = await publicarViral(t.ctx, id, { n: 1, modo: 'nota-borrador' });
  assert.equal(r.estado, 'espera-nota');
  assert.equal(t.sqlite.prepare('SELECT estado FROM notas WHERE id = ?').get(r.notaId).estado, 'borrador');
  assert.equal(t.gh.llamadas.filter((l) => /reel-a-mano/.test(l.url)).length, 0, 'el reel no sale con la nota en borrador');
  assert.match((await publicarViral(t.ctx, id, { n: 1 })).error, /sigue en borrador/);
  t.sqlite.prepare("UPDATE notas SET estado = 'publicada' WHERE id = ?").run(r.notaId);
  const ya = await publicarViral(t.ctx, id, { n: 1 });
  assert.equal(ya.estado, 'publicando');
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) AS c FROM notas').get().c, 1, 'no crea otra nota');
  // con frases marcadas por la verificación, aunque se pida «nota y reel ahora», la nota queda en borrador
  const t2 = montar();
  const id2 = await pedidoListo(t2, {}, NOTA({ verificacion: { marcadas: ['Una frase sin respaldo.'] } }));
  const r2 = await publicarViral(t2.ctx, id2, { n: 1, modo: 'nota-publicada' });
  assert.equal(r2.estado, 'espera-nota');
  assert.match(r2.texto, /verificación sacó 1/);
});

test('sin nota: el reel se enlaza a una nota ya publicada; sin decir cuál no sale; descartar no publica nada', async () => {
  const t = montar();
  const id = await pedidoListo(t, {}, null);
  assert.match((await publicarViral(t.ctx, id, { n: 1 })).error, /Sin nota/);
  t.sqlite.prepare("INSERT INTO notas (id, historia_id, creada, titulo, bajada, cuerpo, seccion, estado, slug) VALUES ('abc1234', 'h', ?, 'Boca es campeón', 'La bajada.', '[]', 'Fútbol', 'publicada', 'boca-es-campeon')").run(AHORA.toISOString());
  assert.match((await sinNotaViral(t.ctx, id, 'zzzzzzz')).error, /No encuentro/);
  const s = await sinNotaViral(t.ctx, id, 'https://radarbalcarce.com/nota/boca-es-campeon-abc1234');
  assert.ok(s.ok);
  const r = await publicarViral(t.ctx, id, { n: 1 });
  assert.equal(r.estado, 'publicando');
  assert.equal(r.url, 'https://radarbalcarce.com/nota/boca-es-campeon-abc1234');
  assert.equal(t.sqlite.prepare('SELECT COUNT(*) AS c FROM notas').get().c, 1, 'no se creó ninguna nota');
  const t2 = montar();
  const id2 = await pedidoListo(t2);
  assert.ok((await descartarViral(t2.ctx, id2)).ok);
  assert.equal((await leerPedido(t2.db, id2)).estado, 'descartado');
  assert.match((await publicarViral(t2.ctx, id2, { n: 1 })).error, /Descartado/);
});

test('anotarAviso: actualiza el pedido o, si se pidió a mano desde GitHub, lo anota; un estado raro no hace nada', async () => {
  const t = montar();
  assert.equal((await anotarAviso(t.db, { id: 'viral-20261127-1200-abc123', estado: 'listo' }, AHORA)).origen, 'github');
  assert.equal(await anotarAviso(t.db, { id: 'viral-20261127-1200-abc123', estado: 'cualquiera' }, AHORA), null);
  assert.equal(await anotarAviso(t.db, { id: '../x', estado: 'listo' }, AHORA), null);
  assert.equal(hashtagDeSeccion('Política'), 'Politica');
  assert.equal(entradasDelViral({ id: 'viral-x', link: 'https://a', voz: 'locutora', guion: ' hola ' }).guion, 'hola');
  assert.equal(piezaDelViral({ id: 'viral-1', opcion: { n: 1, duracion: 30 }, nota: { id: 'abc1234', titulo: 'T', slug: 't', seccion: 'Agro', bajada: 'B' }, resumen: {} }).voz, undefined);
});

test('el audio viaja dentro de la entrada «recorte» (sin tocar el .yml) y el script lo separa', () => {
  assert.equal(recorteConAudio('centro', 'original'), 'centro');
  assert.equal(recorteConAudio('no', 'original+calma-1'), 'no|audio=original+calma-1');
  assert.deepEqual(separarRecorteYAudio('580:540:150:0|audio=energia-1'), { recorte: '580:540:150:0', audio: 'energia-1' });
  assert.deepEqual(separarRecorteYAudio('centro'), { recorte: 'centro', audio: '' });
  assert.deepEqual(separarRecorteYAudio(''), { recorte: 'no', audio: '' });
});
