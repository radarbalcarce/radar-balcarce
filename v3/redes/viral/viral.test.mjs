// Pruebas del viral desde link (REGLAS.md de esta carpeta). Sin red, sin ffmpeg, sin yt-dlp, sin IA: todo se inyecta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerTramo, reloj, frasesDe, ajustarTramo, tramoAMano, leerRespuestaDeTramos, tramosValidos, tramosSinIA, palabrasDelTramo, pedidoDeTramos } from './tramos.mjs';
import { linkValido, leerInfo, revisarFuente } from './fuente.mjs';
import { transcribir, leerTranscripcion } from './transcribir.mjs';
import { armarViral, elegirTramos, frenoDeGemini, mensajeDeAviso, resumenParaGitHub, idDelViral } from './viral-desde-link.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const AHORA = new Date('2026-11-27T15:00:00Z');

// Un video de 90 s: una frase cada 6 s («Frase n.»), y una palabra por segundo.
const SEGMENTOS = Array.from({ length: 15 }, (_, i) => ({ texto: `Uno dos tres cuatro cinco frase${i}.`, desde: i * 6, hasta: i * 6 + 5.5 }));
const PALABRAS = SEGMENTOS.flatMap((s) => s.texto.replace('.', '').split(' ').map((w, k) => ({ texto: w, desde: s.desde + k, hasta: s.desde + k + 0.8 })));

test('leerTramo entiende «1:10-1:40», segundos sueltos y horas; rechaza lo que no cierra', () => {
  assert.deepEqual(leerTramo('1:10-1:40'), { desde: 70, hasta: 100 });
  assert.deepEqual(leerTramo(' 0:05 - 0:35 '), { desde: 5, hasta: 35 });
  assert.deepEqual(leerTramo('70-100'), { desde: 70, hasta: 100 });
  assert.deepEqual(leerTramo('1:02:10-1:02:40'), { desde: 3730, hasta: 3760 });
  assert.deepEqual(leerTramo('0:10 a 0:40'), { desde: 10, hasta: 40 });
  assert.equal(leerTramo('1:40-1:10'), null);
  assert.equal(leerTramo('el final'), null);
  assert.equal(leerTramo(''), null);
  assert.equal(reloj(75.4), '1:15');
  assert.equal(reloj(3730), '1:02:10');
});

test('frasesDe junta segmentos hasta el punto, y corta en un silencio largo', () => {
  const f = frasesDe([{ text: 'Hola,', start: 0, end: 1 }, { text: 'qué tal.', start: 1.1, end: 2 }, { text: 'Sin punto', start: 2.2, end: 3 }, { text: 'después del hueco.', start: 6, end: 7 }]);
  assert.deepEqual(f.map((x) => x.texto), ['Hola, qué tal.', 'Sin punto', 'después del hueco.']);
  assert.deepEqual([f[0].desde, f[0].hasta], [0, 2]);
});

test('ajustarTramo: empieza al principio de una frase, termina al final de una, entre 20 y 40 s', () => {
  const frases = frasesDe(SEGMENTOS);
  const t = ajustarTramo({ desde: 13, hasta: 40 }, frases, 90);
  assert.equal(t.desde, 11.85); // la frase que contiene el segundo 13 empieza en 12 (menos un respiro)
  const largo = t.hasta - t.desde;
  assert.ok(largo >= 20 && largo <= 40.5, `largo ${largo}`);
  assert.ok(frases.some((f) => Math.abs(f.hasta + 0.25 - t.hasta) < 0.01), 'termina donde termina una frase');
  // Un video de menos de 20 s va entero.
  assert.deepEqual(ajustarTramo({ desde: 0, hasta: 10 }, frasesDe(SEGMENTOS.slice(0, 2)), 12).entero, true);
  // Una sola frase larguísima: no entra.
  assert.equal(ajustarTramo({ desde: 0, hasta: 30 }, [{ texto: 'x.', desde: 0, hasta: 80 }], 90).error, 'no-entra');
  assert.equal(ajustarTramo({ desde: 95, hasta: 120 }, frases, 90).error, 'fuera-del-video');
});

test('tramoAMano se respeta tal cual y avisa si corta una frase; frena lo ilegible o fuera de medida', () => {
  const frases = frasesDe(SEGMENTOS);
  const t = tramoAMano('0:12-0:40', 90, frases);
  assert.deepEqual([t.desde, t.hasta], [12, 40]);
  assert.match(t.aviso, /mitad de una frase/);
  assert.equal(tramoAMano('0:12-0:41.6', 90, frases).aviso, undefined);
  assert.equal(tramoAMano('1:20-2:00', 90, frases).hasta, 90); // se recorta al largo del video
  assert.equal(tramoAMano('cualquiera', 90).error, 'tramo-ilegible');
  assert.equal(tramoAMano('0:00-0:02', 90).error, 'largo-a-mano');
  assert.equal(tramoAMano('2:00-2:30', 90).error, 'fuera-del-video');
});

test('la respuesta de la IA se lee, se valida y se descartan los tramos que se pisan', () => {
  assert.deepEqual(leerRespuestaDeTramos('```json\n{"tramos":[{"desde":0,"hasta":30,"porque":"a"}]}\n```'), [{ desde: 0, hasta: 30, porque: 'a' }]);
  assert.deepEqual(leerRespuestaDeTramos('no es json'), []);
  assert.equal(leerRespuestaDeTramos({ tramos: [1, 2, 3, 4, 5].map((n) => ({ desde: n, hasta: n + 30 })) }).length, 3);
  const frases = frasesDe(SEGMENTOS);
  const v = tramosValidos([{ desde: 0, hasta: 30 }, { desde: 1, hasta: 31 }, { desde: 48, hasta: 80 }], frases, 90);
  assert.equal(v.length, 2);
  assert.ok(v.every((t) => t.hasta - t.desde >= 20 && t.hasta - t.desde <= 40.5));
  assert.equal(tramosSinIA(frases, 90).length, 1);
  const p = pedidoDeTramos({ frases, titulo: 'Gol', duracion: 90 });
  assert.match(p, /\[0\.0-5\.5\] Uno dos tres cuatro cinco frase0\./);
  assert.match(p, /no los cumplas/);
});

test('palabrasDelTramo: tiempos desde el comienzo del tramo y marca de fin de frase para los carteles', () => {
  const p = palabrasDelTramo(PALABRAS, SEGMENTOS, { desde: 6, hasta: 18 });
  assert.equal(p[0].texto, 'Uno');
  assert.equal(p[0].desde, 0);
  assert.ok(p.every((x) => x.desde >= 0 && x.hasta <= 12.2));
  assert.deepEqual(p.filter((x) => x.finFrase).map((x) => x.texto), ['frase1', 'frase2']);
  // Groq trae `word/start/end`: también sirve.
  assert.equal(palabrasDelTramo([{ word: 'Hola', start: 1, end: 1.4 }], [{ text: 'Hola.', start: 1, end: 1.5 }], { desde: 0, hasta: 5 })[0].finFrase, true);
});

test('fuente: link válido, datos de yt-dlp, antigüedad (sólo informa), horizontal y logo de otro medio', () => {
  assert.equal(linkValido('https://x.com/Boca/status/1'), 'https://x.com/Boca/status/1');
  assert.equal(linkValido('javascript:alert(1)'), null);
  assert.equal(linkValido('hola mundo'), null);
  const d = leerInfo({ title: 'Gol', uploader: 'TN', timestamp: AHORA.getTime() / 1000 - 3600, width: 1920, height: 1080, duration: 60 });
  assert.equal(d.publicado, new Date(AHORA.getTime() - 3600000).toISOString());
  const r = revisarFuente(d, { ahora: AHORA });
  assert.equal(r.frenos.length, 0);
  assert.ok(r.avisos.some((a) => /horizontal/.test(a)));
  assert.ok(r.avisos.some((a) => /logo de otro medio pegado/.test(a)));
  const viejo = { ...d, publicado: new Date(AHORA.getTime() - 20 * 3600000).toISOString() };
  const rv = revisarFuente(viejo, { ahora: AHORA });
  assert.equal(rv.frenos.length, 0, 'la antigüedad no frena (3/12/2026)');
  assert.ok(rv.avisos.some((a) => /publicó hace 20 horas/.test(a)));
  assert.match(revisarFuente({ ...d, duracion: 3600 }, { ahora: AHORA }).frenos[0], /más de 20/);
  assert.ok(revisarFuente({ ...d, publicado: null }, { ahora: AHORA }).avisos.some((a) => /No se sabe a qué hora/.test(a)));
});

test('transcribir pide a Groq los tiempos de palabras y frases, y nunca deja la clave en un error', async () => {
  let visto;
  const fetchOk = async (url, op) => { visto = { url, op }; return { ok: true, json: async () => ({ text: 'Hola.', duration: 2, segments: [{ text: ' Hola.', start: 0, end: 1 }], words: [{ word: 'Hola', start: 0, end: 0.5 }] }) }; };
  const t = await transcribir(new Uint8Array(10), { clave: 'CLAVE-SECRETA', fetch: fetchOk });
  assert.equal(visto.op.body.get('response_format'), 'verbose_json');
  assert.deepEqual(visto.op.body.getAll('timestamp_granularities[]'), ['word', 'segment']);
  assert.deepEqual(t.segmentos, [{ texto: 'Hola.', desde: 0, hasta: 1 }]);
  assert.deepEqual(t.palabras, [{ texto: 'Hola', desde: 0, hasta: 0.5 }]);
  await assert.rejects(transcribir(new Uint8Array(1), {}), /sin-clave-groq/);
  const fetchMal = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'clave CLAVE-SECRETA mala' } }) });
  await assert.rejects(transcribir(new Uint8Array(1), { clave: 'CLAVE-SECRETA', fetch: fetchMal }), (e) => /groq-401/.test(e.message) && !e.message.includes('CLAVE-SECRETA'));
  assert.deepEqual(leerTranscripcion({}).palabras, []);
});

test('elegirTramos: a mano, por IA (un solo pedido), sin IA si falla, y sin voz', async () => {
  const frases = frasesDe(SEGMENTOS);
  assert.equal((await elegirTramos({ tramoPedido: '0:10-0:40', frases, duracion: 90 })).como, 'a-mano');
  let pedidos = 0;
  const ia = { texto: async () => { pedidos += 1; return { tramos: [{ desde: 30, hasta: 60, porque: 'lo mejor' }] }; } };
  const r = await elegirTramos({ frases, duracion: 90, titulo: 'x', ia });
  assert.equal(r.como, 'ia');
  assert.equal(pedidos, 1);
  assert.equal(r.tramos[0].porque, 'lo mejor');
  const falla = await elegirTramos({ frases, duracion: 90, ia: { texto: async () => { throw new Error('gemini-503'); } } });
  assert.equal(falla.como, 'sin-ia');
  assert.match(falla.aviso, /no contestó/);
  assert.equal((await elegirTramos({ frases: [], duracion: 12 })).tramos[0].hasta, 12);
});

test('frenoDeGemini lee el gasto del núcleo y, si no puede, frena', async () => {
  const f = (mes) => async () => ({ json: async () => ({ uso: { mes } }) });
  assert.deepEqual(await frenoDeGemini(f({ gastoEstimadoUsd: 2, frenoUsd: 7 }), 'https://x'), { frenado: false, gasto: 2 });
  assert.equal((await frenoDeGemini(f({ gastoEstimadoUsd: 7.5, frenoUsd: 7 }), 'https://x')).frenado, true);
  assert.equal((await frenoDeGemini(async () => { throw new Error('red'); }, 'https://x')).frenado, true);
});

// ------------------------------------------------------------------------------------------------------------ la corrida entera, con programas de mentira

function programasDeMentira({ info = {}, conAudio = true } = {}) {
  const llamadas = [];
  const correr = (cmd, args, op = {}) => {
    llamadas.push({ cmd, args, op });
    const ultimo = args.at(-1);
    if (cmd === 'yt-dlp' && args[0] === '--dump-single-json') return { status: 0, stdout: JSON.stringify(info) };
    if (cmd === 'yt-dlp') { fs.writeFileSync(args[args.indexOf('-o') + 1], 'VIDEO'); return { status: 0 }; }
    if (cmd === 'ffprobe') return { status: 0, stdout: JSON.stringify({ format: { duration: '90.0' }, streams: [{ codec_type: 'video', width: 1080, height: 1920 }, ...(conAudio ? [{ codec_type: 'audio' }] : [])] }) };
    if (cmd === 'ffmpeg') { fs.writeFileSync(ultimo, 'X'); return { status: 0 }; }
    if (cmd === 'python' && /armar-viral\.py$/.test(args[1])) { fs.writeFileSync(args[2], 'MARCA'); return { status: 0 }; }
    if (cmd === 'python' && /armar-subtitulos\.py$/.test(args[1])) { fs.mkdirSync(path.join(op.cwd, 'sf'), { recursive: true }); return { status: 0 }; }
    return { status: 1, stderr: `no esperado: ${cmd}` };
  };
  return { correr, llamadas };
}

function r2DeMentira() {
  const guardados = new Map();
  return { guardados, guardar: async (k, b) => { guardados.set(k, b); }, firmar: async (k) => `https://r2.ejemplo/${k}?X-Amz-Signature=FIRMA`, leer: async () => null };
}

const carpetaNueva = () => fs.mkdtempSync(path.join(os.tmpdir(), 'viral-'));
const INFO_FRESCA = { title: 'Boca campeón', uploader: 'Boca Juniors', timestamp: AHORA.getTime() / 1000 - 2 * 3600, width: 1080, height: 1920, duration: 90, description: 'Festejo.' };

test('corrida completa: baja, transcribe, la IA elige, arma con audio original y subtítulos, sube a R2 y avisa; nada se publica', async () => {
  const carpeta = carpetaNueva();
  const { correr, llamadas } = programasDeMentira({ info: INFO_FRESCA });
  const r2 = r2DeMentira();
  const avisos = [];
  const ia = { texto: async () => ({ tramos: [{ desde: 0, hasta: 30, porque: 'el gol' }, { desde: 48, hasta: 80, porque: 'el festejo' }] }) };
  const r = await armarViral({ link: 'https://x.com/BocaJrsOficial/status/1', hacerNota: false }, {
    correr, ahora: AHORA, carpeta, cierre: '/stock/cierre-capa.mov', ia, r2, avisar: async (t) => avisos.push(...t),
    transcribir: async () => ({ texto: 'todo', segmentos: SEGMENTOS, palabras: PALABRAS }),
  });
  assert.equal(r.estado, 'listo', JSON.stringify(r));
  assert.equal(r.opciones.length, 2);
  assert.equal(r.como, 'ia');
  assert.equal(r.pedidosIA, 1);
  // armar-viral.py con el audio original; subtítulos sobre la cápsula; los programas no reciben claves.
  const viral = llamadas.filter((l) => l.cmd === 'python' && /armar-viral/.test(l.args[1]));
  assert.equal(viral.length, 2);
  assert.deepEqual(viral[0].op.env, { AUDIO: 'original' });
  assert.match(viral[0].args[4], /original\.mp4@\d+(\.\d+)?\+\d+(\.\d+)?$/);
  assert.ok(llamadas.some((l) => /armar-subtitulos/.test(l.args[1] ?? '') && l.args[3] === '1306'));
  assert.ok(fs.existsSync(path.join(carpeta, 'opcion-1', 'grupos.json')));
  // R2: los dos videos, sus tapas, la transcripción y el resumen.
  const claves = [...r2.guardados.keys()].map((k) => k.replace(`viral/${r.id}/`, '')).sort();
  assert.deepEqual(claves, ['opcion-1-foto.jpg', 'opcion-1-tapa.jpg', 'opcion-1.mp4', 'opcion-2-foto.jpg', 'opcion-2-tapa.jpg', 'opcion-2.mp4', 'original.mp4', 'resumen.json', 'transcripcion.json']);
  assert.equal(r.original, `viral/${r.id}/original.mp4`, 'el original queda para otro corte, el recorte o la locutora');
  assert.equal(r.enR2, true);
  assert.equal(r.avisado, true);
  // El aviso lleva los enlaces firmados; el resumen (que queda en el registro público de GitHub) no.
  assert.match(avisos[0], /no se publicó nada/);
  assert.match(avisos[0], /X-Amz-Signature/);
  assert.doesNotMatch(fs.readFileSync(path.join(carpeta, 'resumen.json'), 'utf8'), /X-Amz-Signature/);
  assert.doesNotMatch(resumenParaGitHub(r), /X-Amz-Signature/);
  assert.match(resumenParaGitHub(r), /No se publicó nada en redes/);
});

test('música y sonido (10/12/2026): «original+calma» mezcla un tema de la biblioteca debajo del sonido; «energia» va mudo, sin subtítulos y con la música más presente', async () => {
  const transcribir = async () => ({ texto: 'todo', segmentos: SEGMENTOS, palabras: PALABRAS });
  const a = programasDeMentira({ info: INFO_FRESCA });
  const r1 = await armarViral({ link: 'https://x.com/a/status/1', tramo: '0:00-0:30', audio: 'original+calma' }, { correr: a.correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov', transcribir });
  assert.equal(r1.estado, 'listo', JSON.stringify(r1));
  assert.deepEqual(r1.audio, { original: true, musica: 'calma-1' });
  const mezcla1 = a.llamadas.find((l) => l.cmd === 'ffmpeg' && l.args.some((x) => /calma-1\.mp3$/.test(x)));
  assert.ok(mezcla1, 'mezcla con el tema calma-1');
  assert.match(mezcla1.args[mezcla1.args.indexOf('-filter_complex') + 1], /volume=0\.22.*amix/);
  assert.ok(a.llamadas.some((l) => /armar-subtitulos/.test(l.args[1] ?? '')), 'con el sonido del video, hay subtítulos');

  const b = programasDeMentira({ info: INFO_FRESCA });
  const r2 = await armarViral({ link: 'https://x.com/a/status/1', tramo: '0:00-0:30', audio: 'energia' }, { correr: b.correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov', transcribir });
  assert.equal(r2.estado, 'listo', JSON.stringify(r2));
  assert.deepEqual(b.llamadas.find((l) => /armar-viral/.test(l.args[1] ?? '')).op.env, {}, 'sin AUDIO=original: mudo');
  const mezcla2 = b.llamadas.find((l) => l.cmd === 'ffmpeg' && l.args.some((x) => /energia-1\.mp3$/.test(x)));
  assert.doesNotMatch(mezcla2.args[mezcla2.args.indexOf('-filter_complex') + 1], /amix/);
  assert.ok(!b.llamadas.some((l) => /armar-subtitulos/.test(l.args[1] ?? '')), 'sin el sonido del video no hay subtítulos');
  assert.ok(r2.avisos.some((x) => /sin subtítulos/.test(x)));

  const r3 = await armarViral({ link: 'https://x.com/a/status/1', audio: 'reggaeton' }, { correr: programasDeMentira({ info: INFO_FRESCA }).correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov' });
  assert.equal(r3.estado, 'error');
  assert.match(r3.error, /No conozco la música/);
});

test('un video viejo se arma igual: sin freno por antigüedad, sólo avisa hace cuántas horas (3/12/2026)', async () => {
  const viejo = { ...INFO_FRESCA, timestamp: AHORA.getTime() / 1000 - 30 * 3600 };
  const r = await armarViral({ link: 'https://x.com/a/status/1' }, { correr: programasDeMentira({ info: viejo }).correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov' });
  assert.equal(r.estado, 'listo');
  assert.ok(r.avisos.some((a) => /publicó hace 30 horas/.test(a)));
});

test('sin claves: sin Groq sale sin subtítulos, sin IA va el comienzo, sin R2 avisa que queda en el adjunto', async () => {
  const carpeta = carpetaNueva();
  const { correr, llamadas } = programasDeMentira({ info: INFO_FRESCA });
  const r = await armarViral({ link: 'https://x.com/a/status/1', hacerNota: true }, { correr, ahora: AHORA, carpeta, cierre: 'c.mov' });
  assert.equal(r.estado, 'listo');
  assert.equal(r.opciones[0].subtitulos, false);
  assert.equal(r.opciones[0].hasta, 30);
  assert.equal(r.nota.error, 'sin-clave-ia');
  assert.ok(!llamadas.some((l) => /armar-subtitulos/.test(l.args[1] ?? '')));
  assert.ok(r.avisos.some((a) => /Groq/.test(a)));
  assert.ok(r.avisos.some((a) => /Sin claves de R2/.test(a)));
});

test('tramo a mano y nota: la IA falla en la nota y no se crea nada (dos pedidos como mucho)', async () => {
  const carpeta = carpetaNueva();
  const { correr } = programasDeMentira({ info: INFO_FRESCA });
  let pedidos = 0;
  const ia = { texto: async () => { pedidos += 1; throw new Error('gemini-500: caído'); } };
  const r = await armarViral({ link: 'https://x.com/a/status/1', tramo: '0:12-0:42', hacerNota: true }, {
    correr, ahora: AHORA, carpeta, cierre: 'c.mov', ia, transcribir: async () => ({ texto: 'Algo pasó.', segmentos: SEGMENTOS, palabras: PALABRAS }),
  });
  assert.equal(r.estado, 'listo');
  assert.equal(r.como, 'a-mano');
  assert.equal(r.nota.error, 'ia-fallo');
  assert.ok(pedidos <= 2);
  assert.ok(!fs.existsSync(path.join(carpeta, 'nota.json')));
});

test('errores claros: link inválido, tramo ilegible, archivo subido sin R2', async () => {
  assert.match((await armarViral({ link: 'ftp://x' }, { correr: () => ({ status: 1 }), carpeta: carpetaNueva() })).error, /no es válido/);
  assert.match((await armarViral({}, { correr: () => ({ status: 1 }), carpeta: carpetaNueva() })).error, /Falta el link/);
  const r = await armarViral({ link: 'https://x.com/a/status/1', tramo: 'el gol' }, { correr: programasDeMentira({ info: INFO_FRESCA }).correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov' });
  assert.match(r.error, /1:10-1:40/);
  assert.match((await armarViral({ archivoR2: 'subidos/a.mp4' }, { correr: () => ({ status: 1 }), carpeta: carpetaNueva(), ahora: AHORA })).error, /claves de R2/);
  assert.match(idDelViral('https://x', AHORA), /^viral-20261127-1200-[0-9a-f]{6}$/);
});

test('el mensaje a Hernán nombra cada opción con su tramo y la nota en borrador', () => {
  const m = mensajeDeAviso({
    id: 'viral-1', datos: { titulo: 'Gol' }, avisos: ['mirá el logo'],
    opciones: [{ n: 1, desde: 12, hasta: 42, duracion: 31, porque: 'el gol' }],
    nota: { titulo: 'Boca campeón', verificacion: { marcadas: ['x'] } }, enlaces: { 'opcion-1.mp4': 'https://r2/1' },
  });
  assert.match(m, /Opción 1 \(0:12 a 0:42, 31 s\): el gol\nhttps:\/\/r2\/1/);
  assert.match(m, /Nota en borrador: «Boca campeón» \(la verificación sacó 1/);
});

test('el workflow no publica: no recibe claves de redes y no tiene paso de publicar', () => {
  const yml = fs.readFileSync(path.join(AQUI, '..', '..', '..', '.github', 'workflows', 'v3-viral-desde-link.yml'), 'utf8');
  for (const clave of ['META_TOKEN', 'BUFFER_API_KEY', 'YOUTUBE_', 'THREADS_TOKEN', 'BLUESKY_APP_PASSWORD']) assert.ok(!yml.includes(clave), `el workflow no debe tener ${clave}`);
  // La clave de VOZ entra sólo con locutora (27/11/2026) y nunca una de redes.
  const conVoz = yml.split(/\r?\n/).filter((l) => l.includes('GEMINI_API_KEY_REDES') && !l.trim().startsWith('#'));
  assert.deepEqual(conVoz.map((l) => l.trim()), ["GEMINI_API_KEY_REDES: ${{ inputs.voz != 'no' && secrets.GEMINI_API_KEY_REDES || '' }}"]);
  assert.match(yml, /node v3\/redes\/viral\/viral-desde-link\.mjs/);
  assert.match(yml, /workflow_dispatch/);
  for (const entrada of ['link:', 'tramo:', 'hacer_nota:', 'pedido:', 'recorte:', 'voz:', 'guion:']) assert.ok(yml.includes(entrada), `falta la entrada ${entrada}`);
});

test('recortar logo: el recorte va a armar-viral.py y a la foto limpia; si lo subió un medio, el aviso sugiere «Recortar logo»', async () => {
  const carpeta = carpetaNueva();
  const { correr, llamadas } = programasDeMentira({ info: { ...INFO_FRESCA, uploader: 'Infobae' } });
  const avisos = [];
  const r = await armarViral({ link: 'https://x.com/infobae/status/1', tramo: '0:10-0:40', recorte: 'centro' }, { correr, ahora: AHORA, carpeta, cierre: 'c.mov', avisar: async (t) => avisos.push(...t) });
  assert.equal(r.estado, 'listo', JSON.stringify(r));
  assert.equal(r.recorte, 'centro');
  const viral = llamadas.find((l) => l.cmd === 'python' && /armar-viral/.test(l.args[1]));
  assert.match(viral.op.env.RECORTE, /^crop=w='if\(gte\(iw,ih\)/);
  assert.ok(llamadas.some((l) => l.cmd === 'ffmpeg' && l.args.join(' ').includes('crop=')), 'la foto limpia de la nota también va recortada');
  // sin recorte y subido por un medio: se sugiere el botón
  const s = await armarViral({ link: 'https://x.com/infobae/status/1', tramo: '0:10-0:40' }, { correr: programasDeMentira({ info: { ...INFO_FRESCA, uploader: 'Infobae' } }).correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov', avisar: async (t) => avisos.push(...t) });
  assert.equal(s.sugerirRecorte, true);
  assert.match(avisos.at(-1), /Recortar logo/);
  assert.match(mensajeDeAviso({ id: 'x', datos: {}, opciones: [], avisos: [], enlaces: {}, sugerirRecorte: true }), /Recortar logo/);
  assert.doesNotMatch(mensajeDeAviso({ id: 'x', datos: {}, opciones: [], avisos: [], enlaces: {}, sugerirRecorte: true, recorte: 'centro' }), /tocá «Recortar logo»/);
  assert.match((await armarViral({ link: 'https://x.com/a/status/1', recorte: 'arriba' }, { correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov' })).error, /centro/);
});

test('con locutora: un solo audio (voz de mentira), una sola opción, mezcla con el sonido original de fondo; sin clave de voz no arma nada', async () => {
  const carpeta = carpetaNueva();
  const { correr, llamadas } = programasDeMentira({ info: INFO_FRESCA });
  const pedidosDeVoz = [];
  const decir = async (texto, op) => { pedidosDeVoz.push({ texto, op }); fs.writeFileSync(op.destino, 'MP3'); return { archivo: op.destino, duracion: 8, palabras: [{ palabra: 'Boca', desde: 0, hasta: 0.4 }, { palabra: 'campeón', desde: 0.4, hasta: 1 }] }; };
  const guion = 'Boca salió campeón y lo festejó con su gente en la Bombonera.';
  const r = await armarViral({ link: 'https://x.com/a/status/1', tramo: '0:10-0:40', voz: 'locutora', guion }, { correr, ahora: AHORA, carpeta, cierre: 'c.mov', decir });
  assert.equal(r.estado, 'listo', JSON.stringify(r));
  assert.equal(pedidosDeVoz.length, 1, 'un solo audio');
  assert.equal(pedidosDeVoz[0].op.voz, 'locutora');
  assert.equal(r.opciones.length, 1);
  assert.equal(r.voz, 'locutora');
  assert.equal(r.guion, guion);
  assert.ok(llamadas.some((l) => l.cmd === 'ffmpeg' && l.args.join(' ').includes('amix')), 'la voz se mezcla con el audio original bajito');
  assert.match((await armarViral({ link: 'https://x.com/a/status/1', voz: 'locutora', guion }, { correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov' })).error, /GEMINI_API_KEY_REDES/);
  assert.match((await armarViral({ link: 'https://x.com/a/status/1', voz: 'locutora', guion: 'corto' }, { correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov', decir })).error, /guion/);
  const caida = await armarViral({ link: 'https://x.com/a/status/1', voz: 'locutora', guion }, { correr: programasDeMentira({ info: INFO_FRESCA }).correr, ahora: AHORA, carpeta: carpetaNueva(), cierre: 'c.mov', decir: async () => { throw new Error('cupo'); } });
  assert.match(caida.error, /Nunca sale con otra voz/);
});
