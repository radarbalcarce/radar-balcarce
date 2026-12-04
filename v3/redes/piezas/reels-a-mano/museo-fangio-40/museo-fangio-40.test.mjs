// Pruebas del reel «40 años del Museo Fangio» con la voz del locutor (22/11/2026): la pieza, el aviso de IA fuera de los textos, el camino voz → dibujo → archivos con voz y dibujo de mentira,
// el workflow y que «punto com» se escriba radarbalcarce.com. Sin red, sin claves, sin voz, sin Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { leerPieza, armarItem, textosDeLaPieza, accionesDeLaPieza, publicarReelAMano } from '../../publicar-reel-a-mano.mjs';
import { AVISO_DE_IA_TEXTO } from '../../variables.mjs';
import { armarMuseoConVoz, vozDelMuseo, PIEZA_ID } from './armar.mjs';
import { GUION } from '../../../kit3/ensayo-museo.mjs';
import { conLaDireccionEscrita } from '../../../../../reels/voz.mjs';

const AQUI = import.meta.dirname;
const RAIZ = path.join(AQUI, '..', '..', '..', '..', '..');
const veces = (t) => t.split(AVISO_DE_IA_TEXTO).length - 1;

/** Una copia de la carpeta con los archivos que arma el workflow (el mp4 y la tapa) de mentira. */
function copiaConArchivos() {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'museo-pieza-'));
  fs.copyFileSync(path.join(AQUI, 'pieza.json'), path.join(copia, 'pieza.json'));
  fs.writeFileSync(path.join(copia, 'reel.mp4'), 'mp4');
  fs.writeFileSync(path.join(copia, 'tapa.png'), 'png');
  return copia;
}

test('la pieza: locutor, nota hmuseof, título completo, fotos propias en la carpeta y crédito sólo registrado (no va en ningún texto)', () => {
  const copia = copiaConArchivos();
  try {
    const def = leerPieza(copia);
    assert.equal(def.voz, 'locutor');
    assert.equal(def.nota.id, 'hmuseof');
    assert.equal(def.nombre, '40 años del Museo Fangio: el edificio de 1906 que guarda la historia del campeón de Balcarce');
    assert.equal(def.nota.url, 'https://radarbalcarce.com/nota/40-anos-del-museo-fangio-el-edificio-de-1906-que-guarda-la-historia-hmuseof');
    assert.equal(def.historiaDeVideo, true);
    assert.deepEqual(def.buffer, ['tiktok', 'youtube', 'x']);
    assert.deepEqual(def.sociales, ['threads', 'bluesky']);
    assert.ok(accionesDeLaPieza(def).some((a) => a.clave === 'instagram:HISTORIA-VIDEO'));
    assert.deepEqual(def.creditosDeFotos, ['Foto: Museo Fangio (archivo)']);
    assert.ok(!/Museo Fangio (archivo)/.test(def.texto.join(' ')), 'el crédito no va en el texto');
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
  for (const f of ['museo-obras-1985', 'museo-inauguracion-1986', 'fangio-alfa-1951', 'fangio-mercedes-1955', 'fangio-maserati-1957', 'fangio-1987']) assert.ok(fs.existsSync(path.join(AQUI, 'fotos', `${f}.jpg`)), f);
});

test('con voz de IA el aviso NO va en ningún texto (22/11/2026) y sinAviso: false se rechaza', () => {
  const copia = copiaConArchivos();
  try {
    const def = leerPieza(copia);
    assert.equal(armarItem(def).pieza.sinAviso, true);
    const t = textosDeLaPieza(def);
    for (const [red, texto] of Object.entries(t)) if (typeof texto === 'string' && red !== 'youtubeTitulo') assert.equal(veces(texto), 0, red);
    assert.equal(veces(t.youtubeTitulo), 0);
    assert.ok(!/Museo Fangio \(archivo\)\./.test(t.youtubeTitulo));
    fs.writeFileSync(path.join(copia, 'pieza.json'), JSON.stringify({ ...def, sinAviso: false }));
    assert.throws(() => leerPieza(copia), /sinAviso/);
    fs.writeFileSync(path.join(copia, 'pieza.json'), JSON.stringify({ ...def, voz: 'locutora' }));
    assert.equal(leerPieza(copia).voz, 'locutora');
    fs.writeFileSync(path.join(copia, 'pieza.json'), JSON.stringify({ ...def, voz: 'otra' }));
    assert.throws(() => leerPieza(copia), /voz/);
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
});

test('el ensayo no llama a nadie y anota todas las acciones como simuladas', async () => {
  const copia = copiaConArchivos();
  try {
    const r = await publicarReelAMano({ def: leerPieza(copia), carpeta: copia, publicar: false, ahora: new Date('2026-12-03T12:00:00-03:00') }); // fecha fija: la pieza trae YouTube programado para el 4/12
    assert.ok(r.acciones.length >= 9 && r.acciones.every((a) => a.estado === 'simulada'));
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
});

test('«Radar Balcarce punto com» se escribe radarbalcarce.com en los subtítulos', () => {
  const palabras = GUION.replace(/[.,:]/g, '').split(/\s+/).slice(-4).map((texto, i) => ({ texto, desde: i, hasta: i + 0.9 }));
  const fin = conLaDireccionEscrita(palabras);
  assert.equal(fin.at(-1).texto, 'radarbalcarce.com');
  assert.equal(fin.at(-1).desde, 0, 'con el tiempo de la primera palabra');
});

test('armar: pide la voz del locutor con el guion, dibuja con ella y deja reel.mp4, tapa.png y la duración; sin voz alineada o con subtítulos estimados, falla', async () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'museo-armar-'));
  const salida = path.join(carpeta, 'salida');
  fs.copyFileSync(path.join(AQUI, 'pieza.json'), path.join(carpeta, 'pieza.json'));
  const pedidos = [];
  const palabras = GUION.split(/\s+/).map((texto, i) => ({ texto, desde: i * 0.4, hasta: i * 0.4 + 0.35 }));
  const deps = {
    conLaDireccionEscrita,
    decir: async (guion, destino, o) => { pedidos.push({ guion, ...o }); fs.mkdirSync(path.dirname(destino), { recursive: true }); fs.writeFileSync(destino, 'mp3'); return { archivo: destino, duracion: 34, palabras }; },
    dibujar: async (o) => {
      pedidos.push({ dibujar: o });
      fs.writeFileSync(path.join(o.salida, 'm.mp4'), 'mp4'); fs.writeFileSync(path.join(o.salida, 'm.png'), 'png');
      return { mp4: path.join(o.salida, 'm.mp4'), tapa: path.join(o.salida, 'm.png'), duracion: 35.5, pieza: { estimado: false, avisos: [] } };
    },
  };
  try {
    const r = await armarMuseoConVoz({ carpeta, salida, deps });
    assert.equal(pedidos[0].voz, 'locutor');
    assert.equal(pedidos[0].pieza, PIEZA_ID);
    assert.equal(pedidos[0].guion, GUION);
    assert.equal(pedidos[1].dibujar.fotos, path.join(carpeta, 'fotos'));
    assert.equal(pedidos[1].dibujar.palabras.at(-1).texto, 'radarbalcarce.com');
    assert.equal(r.duracion, 35.5);
    assert.ok(fs.existsSync(path.join(carpeta, 'reel.mp4')) && fs.existsSync(path.join(carpeta, 'tapa.png')));
    assert.equal(JSON.parse(fs.readFileSync(path.join(carpeta, 'pieza.json'), 'utf8')).duracion, 35.5);
    assert.equal(JSON.parse(fs.readFileSync(path.join(salida, 'voz.json'), 'utf8')).voz, 'locutor');
    await assert.rejects(vozDelMuseo({ destino: path.join(salida, 'x.mp3'), deps: { ...deps, decir: async () => ({ archivo: 'x', palabras: [] }) } }), /sin voz/);
    await assert.rejects(armarMuseoConVoz({ carpeta, salida, deps: { ...deps, dibujar: async () => ({ mp4: 'a', tapa: 'b', duracion: 1, pieza: { estimado: true } }) } }), /estimados/);
    const sinCupo = { ...deps, decir: async () => { throw new Error('sin cupo de voz hoy'); } };
    await assert.rejects(armarMuseoConVoz({ carpeta, salida, deps: sinCupo }), /cupo/);
  } finally { fs.rmSync(carpeta, { recursive: true, force: true }); }
});

test('el workflow: a mano, publicar «no» por defecto, la clave de voz sólo al armar, las de publicar sólo con publicar = si, el adjunto antes de publicar', () => {
  const y = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'v3-reel-museo-fangio.yml'), 'utf8').replace(/\r/g, '');
  assert.match(y, /workflow_dispatch:/);
  assert.match(y, /publicar:[\s\S]*?default: 'no'/);
  assert.match(y, /GEMINI_API_KEY_REDES: \$\{\{ secrets\.GEMINI_API_KEY_REDES \}\}/);
  assert.ok(!/PEDIDO_POR_PERSONA/.test(y), 'el audio cuenta en el cupo del día');
  for (const s of ['META_TOKEN', 'BUFFER_API_KEY', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'CLOUDFLARE_ACCOUNT_ID', 'TELEGRAM_TOKEN', 'THREADS_TOKEN', 'THREADS_USER_ID', 'BLUESKY_APP_PASSWORD', 'YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN']) {
    assert.ok(y.includes(`${s}: \${{ inputs.publicar == 'si' && secrets.${s} || '' }}`), s);
  }
  assert.ok(y.indexOf('name: reel-museo-fangio') < y.indexOf('run: node v3/redes/piezas/publicar-reel-a-mano.mjs'), 'el mp4 se adjunta antes de publicar');
  assert.match(y, /PIEZA: museo-fangio-40/);
  assert.match(y, /THREADS_VIDEOS: si/);
  assert.match(y, /BLUESKY_VIDEOS: si/);
});
