// Pruebas de «publicar un reel a mano» (21/11/2026, Pronto/Levain): textos, acciones, ensayo sin llamar a nadie, publicación con clientes de mentira, lo ya publicado no se repite, las
// historias son de imagen y una falla a medias queda anotada. Sin red, sin claves, sin voz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  leerPieza, armarItem, textosDeLaPieza, accionesDeLaPieza, elegirAcciones, publicarReelAMano, reelYaPublicado, historiaEnInstagram, historiaEnFacebook, CARPETA_DE_REELS,
} from './publicar-reel-a-mano.mjs';
import { AVISO_DE_IA_TEXTO } from './variables.mjs';
import { CITA, FILA_MAXIMA, svgDeLaHistoria } from './reels-a-mano/pronto-levain/armar-historia.mjs';

const CARPETA = path.join(CARPETA_DE_REELS, 'pronto-levain');
const def = leerPieza(CARPETA);
const plano = (t) => String(t).replace(/\s+/g, ' ');

test('la pieza trae sus archivos, la nota enlazada y los canales pedidos', () => {
  assert.equal(def.id, 'pronto-levain');
  for (const a of [def.video, def.tapa, ...def.historias]) assert.ok(fs.existsSync(path.join(CARPETA, a)), a);
  assert.deepEqual(def.menciones, ['@levain.bce']);
  assert.deepEqual(def.redes, ['facebook', 'instagram']);
  assert.deepEqual(def.buffer, ['tiktok', 'youtube', 'x']);
  assert.ok(def.duracion < 60, 'un Short no pasa de 60 s');
});

test('textos: sin el aviso de voz con IA en ninguna red, título de YouTube en 100, mención a Levain y sin «acá» ni «chico»', () => {
  const t = textosDeLaPieza(def);
  for (const [red, texto] of Object.entries(t)) {
    assert.ok(!texto.includes(AVISO_DE_IA_TEXTO), red);
    assert.ok(!/voz generada|inteligencia artificial/i.test(texto), red);
    assert.ok(!/\bacá\b|\bchic[oa]s?\b/i.test(texto), `${red}: palabra que no va`);
  }
  assert.ok(t.youtubeTitulo.length <= 100 && !t.youtubeTitulo.endsWith('…'));
  for (const red of ['facebook', 'instagram', 'tiktok', 'youtube', 'x']) assert.match(t[red], /@levain\.bce/, red);
  for (const red of ['facebook', 'instagram']) assert.match(t[red], /#Balcarce #RadarBalcarce #Levain/);
  assert.ok(t.x.length <= 270, `X: ${t.x.length}`);
});

test('enlaces: Facebook y YouTube llevan la nota con su origen; Instagram y TikTok, «link en la bio» y ninguna dirección', () => {
  const t = textosDeLaPieza(def);
  assert.match(t.facebook, new RegExp(`${def.nota.url.replace(/[.?]/g, '\\$&')}\\?utm_source=facebook&utm_medium=social&utm_campaign=reel-nota&utm_content=hpronto`));
  assert.match(t.youtube, /utm_source=youtube/);
  for (const red of ['instagram', 'tiktok']) { assert.ok(!/https?:\/\//.test(t[red]), red); assert.match(t[red], /link en la bio/i); }
  assert.ok(!/https?:\/\//.test(t.x), 'X sin enlace (con enlace cuesta 13 veces más, REGLAS de redes)');
});

test('las acciones: reel e historia en Facebook e Instagram y los tres canales de Buffer; SOLO elige y rechaza lo que no existe', () => {
  const todas = accionesDeLaPieza(def);
  assert.deepEqual(todas.map((a) => a.clave), ['facebook:REELS', 'instagram:REELS', 'facebook:HISTORIA-VIDEO', 'instagram:HISTORIA-VIDEO', 'tiktok', 'youtube', 'x', 'threads', 'bluesky']);
  assert.deepEqual(elegirAcciones(todas, 'instagram:REELS, x').map((a) => a.clave), ['instagram:REELS', 'x']);
  assert.equal(elegirAcciones(todas, '').length, 9);
  assert.throws(() => elegirAcciones(todas, 'mastodon'), /no tiene/);
});

test('una pieza mal escrita o sin archivos falla con un mensaje claro', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
  try {
    fs.writeFileSync(path.join(tmp, 'pieza.json'), JSON.stringify({ ...def, video: 'no-esta.mp4' }));
    assert.throws(() => leerPieza(tmp), /falta no-esta\.mp4/);
    fs.writeFileSync(path.join(tmp, 'pieza.json'), JSON.stringify({ ...def, video: '../reel.mp4' }));
    assert.throws(() => leerPieza(tmp), /ruta no permitida/);
    fs.writeFileSync(path.join(tmp, 'pieza.json'), JSON.stringify({ ...def, nota: { ...def.nota, url: 'https://otro.com/x' } }));
    assert.throws(() => leerPieza(tmp), /nota/);
    assert.throws(() => leerPieza(path.join(tmp, 'nada')), /no encuentro/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('si algún texto trajera el aviso de voz con IA, no se publica', () => {
  assert.throws(() => textosDeLaPieza({ ...def, texto: [...def.texto, AVISO_DE_IA_TEXTO] }), /aviso/);
});

// ------------------------------------------------------------------ clientes de mentira

function mundo({ fallar = [], recientes = {} } = {}) {
  const llamadas = [];
  const cliente = {
    llamadas,
    pagina: async () => ({ tokenPagina: 'tp', instagramId: 'ig1' }),
    async pedir(camino, { metodo = 'GET', params = {} } = {}) {
      llamadas.push({ camino, metodo, params });
      if (fallar.includes(camino)) throw new Error(`falla ${camino}`);
      if (camino.endsWith('/photos')) return { id: 'foto1' };
      if (camino.endsWith('/photo_stories')) return { success: true, post_id: 'hf1' };
      if (camino.endsWith('/media')) return { id: 'cont1' };
      if (camino === 'cont1') return { status_code: 'FINISHED' };
      if (camino.endsWith('/media_publish')) return { id: 'hi1' };
      return {};
    },
    publicarVideoEnFacebook: async (o) => { llamadas.push({ fb: o.tipo, pie: o.pie, tapa: !!o.tapa, bytes: o.video.length }); if (fallar.includes('fb-reel')) throw new Error('Meta rechazó'); return { id: 'vf1' }; },
    publicarVideoEnInstagram: async (o) => { llamadas.push({ ig: o.tipo, pie: o.pie, tapaMs: o.tapaMs }); return { id: 'vi1' }; },
    permalinkDeInstagram: async () => 'https://instagram.com/reel/x',
    publicacionesRecientesDeInstagram: async () => recientes.instagram ?? [],
    publicacionesRecientesDeFacebook: async () => recientes.facebook ?? [],
  };
  const subidas = [];
  const buffer = [];
  const sociales = [];
  const deps = {
    clienteMeta: () => cliente,
    paginaId: 'PAG',
    tapaJpeg: async () => Buffer.from('jpg'),
    subirVideo: async (archivo, o) => { subidas.push({ video: o.nombre }); return `https://radar-redes.example/video/${o.huella}/${o.nombre}`; },
    subirImagen: async (png, o) => { subidas.push({ imagen: path.basename(png), prefijo: o.prefijo }); return `https://radar-redes.example/placa/${o.prefijo}.jpg`; },
    publicarEnBuffer: async (o) => { buffer.push(o); return { [o.redes[0]]: fallar.includes(o.redes[0]) ? { ok: false, motivo: 'canal caído' } : { ok: true, id: `b-${o.redes[0]}` } }; },
    clienteThreads: async () => ({ publicarVideo: async (o) => { sociales.push({ red: 'threads', ...o }); if (fallar.includes('threads')) throw new Error('Threads rechazó'); return { id: 'th1' }; } }),
    clienteBluesky: () => ({ publicarVideo: async (o) => { sociales.push({ red: 'bluesky', ...o }); return { uri: 'at://bs1' }; } }),
    envSocial: { THREADS_VIDEOS: 'si', BLUESKY_VIDEOS: 'si', BLUESKY_APP_PASSWORD: 'x' },
    log: () => {},
  };
  return { cliente, deps, subidas, buffer, sociales };
}

test('ENSAYO (publicar no): anota todo como «simulada» y no llama a nadie', async () => {
  const m = mundo();
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: false, deps: m.deps });
  assert.deepEqual([...new Set(r.acciones.map((a) => a.estado))], ['simulada']);
  assert.equal(r.acciones.length, 9);
  assert.equal(m.cliente.llamadas.length, 0);
  assert.equal(m.subidas.length, 0);
  assert.equal(m.buffer.length, 0);
});

test('PUBLICAR: reel con tapa y texto en Facebook e Instagram, historia con el MISMO video y los tres canales de Buffer con el mismo mp4', async () => {
  const m = mundo();
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, deps: m.deps });
  assert.deepEqual(r.acciones.map((a) => `${a.clave}=${a.estado}`), ['facebook:REELS=ok', 'instagram:REELS=ok', 'facebook:HISTORIA-VIDEO=ok', 'instagram:HISTORIA-VIDEO=ok', 'tiktok=ok', 'youtube=ok', 'x=ok', 'threads=ok', 'bluesky=ok']);
  const fb = m.cliente.llamadas.find((l) => l.fb === 'REELS');
  assert.equal(fb.tapa, true);
  assert.equal(fb.bytes, fs.statSync(path.join(CARPETA, def.video)).size);
  assert.equal(fb.pie, r.textos.facebook);
  assert.equal(m.cliente.llamadas.find((l) => l.ig === 'REELS').pie, r.textos.instagram);
  // la historia es el MISMO video con su voz (nunca una historia sin audio): una llamada STORIES por red con el mp4
  assert.ok(m.cliente.llamadas.some((l) => l.fb === 'STORIES' && l.bytes === fs.statSync(path.join(CARPETA, def.video)).size));
  assert.ok(m.cliente.llamadas.some((l) => l.ig === 'STORIES'));
  assert.ok(!m.cliente.llamadas.some((l) => l.camino === 'PAG/photo_stories'), 'no hay historia de imagen');
  assert.equal(m.subidas.filter((s) => s.video).length, 1);
  assert.deepEqual(m.buffer.map((b) => b.redes[0]), ['tiktok', 'youtube', 'x']);
  assert.equal(m.buffer.find((b) => b.redes[0] === 'youtube').titulo, r.textos.youtubeTitulo);
  assert.equal(m.buffer.find((b) => b.redes[0] === 'x').texto, r.textos.x);
  assert.ok(m.buffer.every((b) => !b.texto.includes(AVISO_DE_IA_TEXTO)));
});

test('lo ya publicado no se repite: un reel que ya está en la página o en Instagram no se vuelve a subir', async () => {
  const m = mundo({ recientes: { instagram: [{ id: 'x', caption: `${def.nombre}\n\nlo que sea` }], facebook: [{ id: 'y', caption: 'otro posteo' }] } });
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'facebook:REELS,instagram:REELS', deps: m.deps });
  assert.deepEqual(r.acciones.map((a) => `${a.clave}=${a.estado}`), ['facebook:REELS=ok', 'instagram:REELS=ya-publicada']);
  assert.ok(!m.cliente.llamadas.some((l) => l.ig === 'REELS'));
  assert.equal(await reelYaPublicado({ publicacionesRecientesDeInstagram: async () => { throw new Error('Meta no contesta'); } }, 'instagram', def.nombre), false);
});

test('una falla a medias queda anotada y no frena a las demás; SOLO reintenta únicamente lo que falló', async () => {
  const m = mundo({ fallar: ['fb-reel', 'PAG/photo_stories', 'tiktok'] });
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, deps: m.deps });
  const est = Object.fromEntries(r.acciones.map((a) => [a.clave, a.estado]));
  assert.deepEqual(est, { 'facebook:REELS': 'error', 'instagram:REELS': 'ok', 'facebook:HISTORIA-VIDEO': 'error', 'instagram:HISTORIA-VIDEO': 'ok', tiktok: 'error', youtube: 'ok', x: 'ok', threads: 'ok', bluesky: 'ok' });
  assert.match(r.acciones.find((a) => a.clave === 'tiktok').error, /canal caído/);
  const otra = mundo();
  const r2 = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'facebook:REELS,facebook:HISTORIA-VIDEO,tiktok', deps: otra.deps });
  assert.deepEqual(r2.acciones.map((a) => a.estado), ['ok', 'ok', 'ok']);
  assert.ok(!otra.cliente.llamadas.some((l) => l.ig || l.camino === 'ig1/media'));
  assert.deepEqual(otra.buffer.map((b) => b.redes[0]), ['tiktok']);
});

test('si no se puede subir la imagen de la historia, falla la historia y el reel sale igual', async () => {
  const m = mundo();
  m.deps.subirImagen = async () => { throw new Error('R2 caído'); };
  const r = await publicarReelAMano({ def: { ...def, historias: ['historia-1.png'], historiaDeVideo: false }, carpeta: CARPETA, publicar: true, solo: 'instagram:REELS,instagram:STORIES', deps: m.deps });
  assert.deepEqual(r.acciones.map((a) => a.estado), ['ok', 'error']);
  assert.match(r.acciones[1].error, /R2 caído/);
});

test('sin clave de Buffer, los canales fallan claro (no se publica en silencio a medias)', async () => {
  const m = mundo();
  m.deps.publicarEnBuffer = null;
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'youtube', deps: m.deps });
  assert.equal(r.acciones[0].estado, 'error');
  assert.match(r.acciones[0].error, /BUFFER_API_KEY/);
});

test('las historias de imagen hablan con la API de Meta como corresponde', async () => {
  const m = mundo();
  const ig = await historiaEnInstagram(m.cliente, { imagenUrl: 'https://x/a.jpg', esperar: async () => {} });
  assert.equal(ig.id, 'hi1');
  const fb = await historiaEnFacebook(m.cliente, { imagenUrl: 'https://x/a.jpg', paginaId: 'PAG' });
  assert.equal(fb.id, 'hf1');
  const rota = { ...m.cliente, pedir: async (c) => (c.endsWith('/photo_stories') ? { success: false } : { id: 'f' }) };
  await assert.rejects(historiaEnFacebook(rota, { imagenUrl: 'x', paginaId: 'PAG' }), /no aceptó/);
});

// ------------------------------------------------------------------ la imagen de la historia

test('la historia lleva la cita entera de Joaquín, su firma y el cierre de la marca, sin nada pasada la fila 1670', () => {
  const { svg, lineas, yUltimaBase } = svgDeLaHistoria();
  assert.equal(plano(lineas.join(' ')), plano(CITA));
  assert.match(CITA, /^«Subí un video en tono de humor/);
  assert.match(CITA, /compartir lo que voy aprendiendo\.»$/);
  assert.ok(svg.includes('Joaquín Mollano · Levain') && svg.includes('radarbalcarce.com') && svg.includes('>Radar <tspan'));
  assert.ok(svg.includes('#B91C1C'), 'color de la sección Balcarce');
  assert.ok(yUltimaBase < 1478, 'la firma de la cita queda sobre la raya del cierre');
  const ys = [...svg.matchAll(/ y="(\d+(?:\.\d+)?)"/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...ys) < FILA_MAXIMA, `nada debajo de la fila ${FILA_MAXIMA}: ${Math.max(...ys)}`);
  const png = fs.readFileSync(path.join(CARPETA, 'historia-1.png'));
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1920);
});

test('armarItem: sin aviso ni voz de IA en la pieza (decisión de Hernán)', () => {
  const { item, pieza } = armarItem(def);
  assert.equal(pieza.aviso, undefined);
  assert.equal(item.datos.nota.id, 'hpronto');
});

// ------------------------------------------------------------------ Threads y Bluesky

test('Threads y Bluesky: textos al largo de cada red, sin aviso de IA, con el enlace limpio; la cuenta de Instagram sólo en Threads', async () => {
  const { MAXIMO_THREADS, medidaDeThreads } = await import('../threads.mjs');
  const { MAXIMO_BLUESKY, grafemas } = await import('../bluesky.mjs');
  const t = textosDeLaPieza(def);
  assert.ok(medidaDeThreads(t.threads) <= MAXIMO_THREADS && grafemas(t.bluesky) <= MAXIMO_BLUESKY);
  for (const red of ['threads', 'bluesky']) {
    assert.ok(!t[red].includes(AVISO_DE_IA_TEXTO), red);
    assert.ok(t[red].includes(def.nota.url), `${red}: enlace limpio`);
    assert.ok(!/utm_|\bacá\b|\bchic[oa]s?\b/i.test(t[red]), red);
    assert.match(t[red], /Levain/);
  }
  assert.match(t.threads, /Levain \(@levain\.bce\)/);
  assert.ok(!t.bluesky.includes('@levain.bce'), 'en Bluesky esa cuenta no existe');
});

test('PUBLICAR en Threads y Bluesky: el mismo mp4, el texto revisado y los límites de cada red (53 s y 8,8 MB entran)', async () => {
  const m = mundo();
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'threads,bluesky', deps: m.deps });
  assert.deepEqual(r.acciones.map((a) => `${a.clave}=${a.estado}`), ['threads=ok', 'bluesky=ok']);
  const th = m.sociales.find((s) => s.red === 'threads');
  const bs = m.sociales.find((s) => s.red === 'bluesky');
  assert.equal(th.texto, r.textos.threads);
  assert.equal(bs.texto, r.textos.bluesky);
  assert.ok(th.video.startsWith('https://radar-redes.example/video/'));
  assert.equal(bs.video.bytes.length, fs.statSync(path.join(CARPETA, def.video)).size);
  assert.ok(!m.cliente.llamadas.length && !m.buffer.length, 'sólo esas dos redes');
});

test('Threads y Bluesky: una falla de una no frena a la otra; una apagada o sin secretos cuenta como error (se pidió a mano)', async () => {
  const m = mundo({ fallar: ['threads'] });
  const r = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'threads,bluesky', deps: m.deps });
  assert.deepEqual(r.acciones.map((a) => a.estado), ['error', 'ok']);
  const apagado = mundo();
  apagado.deps.envSocial = { THREADS_VIDEOS: 'si' };
  const r2 = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'bluesky', deps: apagado.deps });
  assert.equal(r2.acciones[0].estado, 'error');
  assert.match(r2.acciones[0].error, /omitida/);
  const sinToken = mundo();
  sinToken.deps.clienteThreads = async () => null;
  const r3 = await publicarReelAMano({ def, carpeta: CARPETA, publicar: true, solo: 'threads', deps: sinToken.deps });
  assert.match(r3.acciones[0].error, /sin secretos/);
});

test('el workflow pasa los secretos de Threads y Bluesky sólo al publicar', () => {
  const y = fs.readFileSync(path.join(import.meta.dirname, '..', '..', '..', '.github', 'workflows', 'v3-reel-a-mano.yml'), 'utf8');
  for (const s of ['TELEGRAM_TOKEN', 'THREADS_TOKEN', 'THREADS_USER_ID', 'BLUESKY_APP_PASSWORD']) assert.ok(y.includes(`${s}: ${'$'}{{ inputs.publicar == 'si' && secrets.${s} || '' }}`), s);
  assert.match(y, /THREADS_VIDEOS: si/);
  assert.match(y, /BLUESKY_VIDEOS: si/);
});

test('voz y aviso (21/11/2026): esta herramienta es sólo para la voz propia («mia»); «locutora» se niega; «sinAviso: false» pone el aviso exactamente una vez en cada red', () => {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-a-mano-'));
  try {
    for (const a of fs.readdirSync(CARPETA)) fs.copyFileSync(path.join(CARPETA, a), path.join(copia, a));
    const escribir = (extra) => fs.writeFileSync(path.join(copia, 'pieza.json'), JSON.stringify({ ...def, ...extra }));
    escribir({ voz: 'locutora' });
    assert.throws(() => leerPieza(copia), /voz/);
    escribir({ sinAviso: 'no' });
    assert.throws(() => leerPieza(copia), /sinAviso/);
    escribir({ voz: 'mia' });
    assert.equal(leerPieza(copia).voz, 'mia');
    assert.equal(armarItem(def).pieza.sinAviso, true, 'por defecto, como siempre: sin aviso');
    const conAviso = { ...def, sinAviso: false };
    const { pieza } = armarItem(conAviso);
    assert.equal(pieza.sinAviso, false);
    const textos = textosDeLaPieza(conAviso);
    for (const [red, texto] of Object.entries(textos)) if (typeof texto === 'string' && red !== 'youtubeTitulo') assert.ok((texto.split(AVISO_DE_IA_TEXTO).length - 1) <= 1, red);
    assert.equal((textos.facebook.split(AVISO_DE_IA_TEXTO).length - 1), 1, 'Facebook lo lleva una vez');
    assert.equal((textos.instagram.split(AVISO_DE_IA_TEXTO).length - 1), 1, 'Instagram lo lleva una vez');
    assert.equal((textosDeLaPieza(def).facebook.split(AVISO_DE_IA_TEXTO).length - 1), 0, 'sin la marca, ninguno');
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
});
