// El enlace al reel en la nota también para los reels subidos a mano (22/11/2026, Hernán): el endpoint POST /reels/enlazar del Worker de redes, lo que manda el programa
// publicar-reel-a-mano.mjs y el modo SOLO=enlazar. Sin red (un servidor local de mentira), sin claves, sin voz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { crearRedes, contrasenaDelWebhook } from './redes.mjs';
import { reelsValidos } from './piezas-plan.mjs';
import { baseDePrueba, guardarNota } from './ayuda-pruebas.mjs';
import { reelsDeLasAcciones, enlazarReelEnLaNota, notaDeLaCarpeta, reelsParaEnlazar, CARPETA_DE_REELS } from './piezas/publicar-reel-a-mano.mjs';

const TOKEN = 'tg-prueba';
const FB = 'https://www.facebook.com/reel/123';
const IG = 'https://www.instagram.com/reel/ABC/';
const leer = (rel) => fs.readFileSync(path.join(import.meta.dirname, rel), 'utf8');

function armar() {
  const base = baseDePrueba();
  guardarNota(base.sqlite, { id: 'rgkxfax', titulo: 'Scaloni', creada: '2026-11-22T12:00:00Z' });
  const redes = crearRedes({ ahora: () => new Date('2026-11-22T15:00:00Z'), fetchFn: async () => new Response('{}') });
  const env = { DB: base.DB, TELEGRAM_TOKEN: TOKEN };
  const llamar = async (cuerpo, { clave = true } = {}) => {
    const headers = { 'content-type': 'application/json', ...(clave ? { 'x-radar-contrasena': await contrasenaDelWebhook(TOKEN) } : {}) };
    return redes.manejar(new Request('https://x/reels/enlazar', { method: 'POST', headers, body: JSON.stringify(cuerpo) }), env);
  };
  const ficha = () => JSON.parse(base.sqlite.prepare('SELECT ficha FROM notas WHERE id = ?').get('rgkxfax').ficha ?? '{}');
  return { ...base, llamar, ficha };
}

test('reelsValidos: sólo https de Facebook e Instagram, sin espacios ni comillas', () => {
  assert.deepEqual(reelsValidos({ facebook: FB, instagram: IG }), { facebook: FB, instagram: IG });
  assert.deepEqual(reelsValidos({ facebook: 'http://www.facebook.com/reel/1', instagram: 'https://malo.example.com/x' }), {});
  assert.deepEqual(reelsValidos({ facebook: 'https://www.facebook.com/reel/1 "x"', instagram: 'javascript:alert(1)' }), {});
  assert.deepEqual(reelsValidos({ facebook: 5, instagram: null }), {});
  assert.deepEqual(reelsValidos(), {});
});

test('POST /reels/enlazar: pide la contraseña, valida, anota en la nota, suma sin pisar y avisa si la nota no existe', async () => {
  const t = armar();
  assert.equal((await t.llamar({ notaId: 'rgkxfax', facebook: FB }, { clave: false })).status, 403);
  assert.equal((await t.llamar({ notaId: '../x', facebook: FB })).status, 400);
  assert.equal((await t.llamar({ notaId: 'rgkxfax', facebook: 'https://malo.example.com/x' })).status, 400, 'sin ninguna dirección válida');
  assert.equal((await t.llamar({ notaId: 'noexiste', facebook: FB })).status, 404);
  assert.deepEqual(t.ficha().reels, undefined);

  const uno = await t.llamar({ notaId: 'rgkxfax', facebook: FB, instagram: 'https://malo.example.com/x' });
  assert.equal(uno.status, 200);
  assert.deepEqual(t.ficha().reels, { facebook: FB }, 'la dirección mala no se guarda');
  assert.equal((await t.llamar({ notaId: 'rgkxfax', instagram: IG })).status, 200);
  assert.deepEqual(t.ficha().reels, { facebook: FB, instagram: IG }, 'suma a lo que ya había');
});

test('reelsDeLasAcciones: sólo los reels que salieron (no historias, no errores, no «ya-publicada»)', () => {
  const acciones = [
    { red: 'facebook', tipo: 'REELS', estado: 'ok', url: FB }, { red: 'instagram', tipo: 'REELS', estado: 'ya-publicada' },
    { red: 'facebook', tipo: 'STORIES', estado: 'ok', url: 'https://www.facebook.com/stories/1' }, { red: 'tiktok', tipo: 'VIDEO', estado: 'ok', url: 'https://tiktok.com/x' },
  ];
  assert.deepEqual(reelsDeLasAcciones(acciones), { facebook: FB });
  assert.deepEqual(reelsDeLasAcciones([{ red: 'instagram', tipo: 'REELS', estado: 'ok', url: IG }]), { instagram: IG });
  assert.deepEqual(reelsDeLasAcciones([{ red: 'instagram', tipo: 'REELS', estado: 'error' }]), {});
  assert.deepEqual(reelsDeLasAcciones(undefined), {});
});

test('enlazarReelEnLaNota: manda notaId y direcciones con la contraseña derivada; nunca tira (el reel ya salió)', async () => {
  const pedidos = [];
  const ok = await enlazarReelEnLaNota({ notaId: 'rgkxfax', reels: { facebook: FB, instagram: IG }, env: { TELEGRAM_TOKEN: TOKEN }, fetchFn: async (u, o) => { pedidos.push({ u, o }); return new Response('{"ok":true}'); } });
  assert.equal(ok.ok, true);
  assert.match(pedidos[0].u, /\/reels\/enlazar$/);
  assert.equal(pedidos[0].o.headers['x-radar-contrasena'], await contrasenaDelWebhook(TOKEN));
  assert.deepEqual(JSON.parse(pedidos[0].o.body), { notaId: 'rgkxfax', facebook: FB, instagram: IG });
  assert.equal(JSON.stringify(pedidos).includes(TOKEN), false, 'el token no viaja');
  const mal = await enlazarReelEnLaNota({ notaId: 'x', reels: { facebook: FB }, env: { TELEGRAM_TOKEN: TOKEN }, fetchFn: async () => new Response('no', { status: 404 }) });
  assert.equal(mal.ok, false); assert.match(mal.error, /404/);
  const cae = await enlazarReelEnLaNota({ notaId: 'x', reels: { facebook: FB }, env: { TELEGRAM_TOKEN: TOKEN }, fetchFn: async () => { throw new Error('sin red'); } });
  assert.equal(cae.ok, false);
  assert.equal((await enlazarReelEnLaNota({ notaId: 'x', reels: { facebook: FB }, env: {} })).ok, false, 'sin TELEGRAM_TOKEN');
  assert.equal((await enlazarReelEnLaNota({ notaId: 'x', reels: {}, env: { TELEGRAM_TOKEN: TOKEN } })).ok, false, 'sin direcciones');
});

test('los dos reels de hoy: la carpeta dice a qué nota van (sin exigir el mp4) y las direcciones salen del entorno o de un resultado.json', () => {
  assert.equal(notaDeLaCarpeta(path.join(CARPETA_DE_REELS, 'viral-scaloni')), 'rgkxfax');
  assert.equal(notaDeLaCarpeta(path.join(CARPETA_DE_REELS, 'museo-fangio-40')), 'hmuseof');
  assert.deepEqual(reelsParaEnlazar({ ENLACE_FACEBOOK: FB, ENLACE_INSTAGRAM: ' ' + IG + ' ' }), { facebook: FB, instagram: IG });
  assert.deepEqual(reelsParaEnlazar({ ENLACE_FACEBOOK: 'http://malo' }), {});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'resultado-'));
  try {
    const ruta = path.join(tmp, 'resultado.json');
    fs.writeFileSync(ruta, JSON.stringify({ acciones: [{ red: 'facebook', tipo: 'REELS', estado: 'ok', url: FB }, { red: 'instagram', tipo: 'REELS', estado: 'ok', url: IG }] }));
    assert.deepEqual(reelsParaEnlazar({ RESULTADO: ruta }), { facebook: FB, instagram: IG });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

/** Corre el programa de verdad con un Worker de mentira en un puerto local. */
async function correrPrograma(env, atender) {
  const pedidos = [];
  const servidor = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (d) => { cuerpo += d; });
    req.on('end', () => { pedidos.push({ url: req.url, clave: req.headers['x-radar-contrasena'], cuerpo }); res.writeHead(atender.status, { 'content-type': 'application/json' }); res.end('{}'); });
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const puerto = servidor.address().port;
  try {
    const salida = await new Promise((resolver) => {
      const hijo = spawn(process.execPath, [path.join(import.meta.dirname, 'piezas', 'publicar-reel-a-mano.mjs')], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...env, REDES_URL: `http://127.0.0.1:${puerto}` } });
      let texto = '';
      hijo.stdout.on('data', (d) => { texto += d; }); hijo.stderr.on('data', (d) => { texto += d; });
      hijo.on('close', (codigo) => resolver({ codigo, texto }));
    });
    return { ...salida, pedidos };
  } finally { servidor.close(); }
}

test('SOLO=enlazar con PUBLICAR=si: anota los enlaces del reel ya publicado, sin META_TOKEN ni mp4 y sin tocar ninguna red', async () => {
  const r = await correrPrograma({ PIEZA: 'museo-fangio-40', SOLO: 'enlazar', PUBLICAR: 'si', TELEGRAM_TOKEN: TOKEN, ENLACE_FACEBOOK: FB, ENLACE_INSTAGRAM: IG }, { status: 200 });
  assert.equal(r.codigo, 0, r.texto);
  assert.match(r.texto, /ENLAZADO: la nota hmuseof/);
  assert.equal(r.pedidos.length, 1);
  assert.equal(r.pedidos[0].url, '/reels/enlazar');
  assert.equal(r.pedidos[0].clave, await contrasenaDelWebhook(TOKEN));
  assert.deepEqual(JSON.parse(r.pedidos[0].cuerpo), { notaId: 'hmuseof', facebook: FB, instagram: IG });
});

test('SOLO=enlazar: sin PUBLICAR=si es ensayo (no llama a nadie); sin direcciones o si el Worker dice que no, termina con error y lo dice', async () => {
  const ensayo = await correrPrograma({ PIEZA: 'viral-scaloni', SOLO: 'enlazar', ENLACE_FACEBOOK: FB }, { status: 200 });
  assert.equal(ensayo.codigo, 0, ensayo.texto); assert.match(ensayo.texto, /ENSAYO.*rgkxfax/); assert.equal(ensayo.pedidos.length, 0);
  const sin = await correrPrograma({ PIEZA: 'viral-scaloni', SOLO: 'enlazar', PUBLICAR: 'si', TELEGRAM_TOKEN: TOKEN }, { status: 200 });
  assert.notEqual(sin.codigo, 0); assert.match(sin.texto, /ENLACE_FACEBOOK/); assert.equal(sin.pedidos.length, 0);
  const no = await correrPrograma({ PIEZA: 'viral-scaloni', SOLO: 'enlazar', PUBLICAR: 'si', TELEGRAM_TOKEN: TOKEN, ENLACE_INSTAGRAM: IG }, { status: 404 });
  assert.notEqual(no.codigo, 0); assert.match(no.texto, /NO SE PUDO ENLAZAR.*404/);
});

test('los workflows de reels a mano pasan TELEGRAM_TOKEN sólo al publicar, y el genérico trae las direcciones para enlazar', () => {
  for (const f of ['v3-reel-a-mano.yml', 'v3-reel-museo-fangio.yml']) {
    const t = leer(`../../.github/workflows/${f}`);
    assert.match(t, /TELEGRAM_TOKEN: \$\{\{ inputs\.publicar == 'si' && secrets\.TELEGRAM_TOKEN \|\| '' \}\}/, f);
  }
  const t = leer('../../.github/workflows/v3-reel-a-mano.yml');
  assert.match(t, /enlace_facebook:/); assert.match(t, /enlace_instagram:/);
  assert.match(t, /ENLACE_FACEBOOK: \$\{\{ inputs\.enlace_facebook \}\}/); assert.match(t, /ENLACE_INSTAGRAM: \$\{\{ inputs\.enlace_instagram \}\}/);
});
