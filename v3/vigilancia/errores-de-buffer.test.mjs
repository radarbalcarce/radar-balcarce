// Pruebas de la vigilancia de Buffer (errores-de-buffer.mjs). Sin red: Buffer y Telegram son de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { conError, losNuevos, mensajeDeAviso, motivoEnCastellano, podar, vigilarBuffer, tituloDelPosteo } from './errores-de-buffer.mjs';
import { DISPAROS } from '../redes/disparar-acciones.mjs';

const AHORA = new Date('2026-11-21T20:00:00Z');
const canales = [{ id: 'c1', servicio: 'youtube' }, { id: 'c2', servicio: 'tiktok' }];
const yt = { id: 'p1', status: 'error', text: 'El intendente anunció obras\nmás texto', channelId: 'c1', createdAt: '2026-11-21T14:00:00Z', error: { message: 'You have reached the daily posting limit' } };
const buenoTT = { id: 'p2', status: 'sent', text: 'otro', channelId: 'c2', createdAt: '2026-11-21T14:00:00Z', error: null };
const viejo = { id: 'p3', status: 'error', text: 'viejo', channelId: 'c2', createdAt: '2026-11-19T14:00:00Z', error: { message: 'x' } };
const porId = Object.fromEntries(canales.map((c) => [c.id, c]));

test('se queda sólo con los posteos con error de las últimas 24 horas, con red, título y motivo simple', () => {
  const e = conError([yt, buenoTT, viejo], porId, AHORA);
  assert.equal(e.length, 1);
  assert.equal(e[0].red, 'YouTube');
  assert.equal(e[0].titulo, 'El intendente anunció obras');
  assert.match(e[0].motivo, /límite diario/);
});

test('motivos: límite, conexión, desconocido y vacío; título largo se recorta', () => {
  assert.match(motivoEnCastellano('Daily posting limit reached'), /límite diario/);
  assert.match(motivoEnCastellano('Token expired'), /reconectar/);
  assert.match(motivoEnCastellano('algo raro'), /Buffer dijo/);
  assert.match(motivoEnCastellano(''), /no dijo el motivo/);
  assert.ok(tituloDelPosteo('a'.repeat(200)).length <= 90);
});

test('sin avisos repetidos: lo ya avisado no vuelve y lo viejo se olvida', () => {
  const e = conError([yt], porId, AHORA);
  assert.equal(losNuevos(e, { p1: AHORA.toISOString() }).length, 0);
  assert.equal(losNuevos(e, {}).length, 1);
  assert.deepEqual(podar({ a: '2026-11-10T00:00:00Z', b: '2026-11-21T00:00:00Z' }, AHORA), { b: '2026-11-21T00:00:00Z' });
  assert.match(mensajeDeAviso(e), /YouTube/);
  assert.equal(mensajeDeAviso([]), '');
});

function armar({ posteos = [yt], decirOk = true, buffer = true } = {}) {
  const estado = { guardado: {}, dichos: [] };
  return {
    estado,
    deps: {
      ahora: AHORA,
      leerBuffer: async () => (buffer ? { ok: true, posteos, canales } : { ok: false, motivo: 'HTTP 500' }),
      decir: async (t) => { estado.dichos.push(t); return decirOk; },
      leer: () => estado.guardado,
      guardar: (x) => { estado.guardado = x; },
    },
  };
}

test('avisa una sola vez: la segunda vuelta con el mismo error no manda nada', async () => {
  const { estado, deps } = armar();
  assert.deepEqual(await vigilarBuffer(deps), { ok: true, errores: 1, avisados: 1 });
  assert.equal(estado.dichos.length, 1);
  assert.deepEqual(await vigilarBuffer(deps), { ok: true, errores: 1, avisados: 0 });
  assert.equal(estado.dichos.length, 1);
});

test('si Telegram falla no se marca como avisado (se reintenta); si Buffer falla no se avisa nada y se ve el fallo', async () => {
  const a = armar({ decirOk: false });
  const r = await vigilarBuffer(a.deps);
  assert.equal(r.ok, false); assert.deepEqual(a.estado.guardado, {});
  const b = armar({ buffer: false });
  const r2 = await vigilarBuffer(b.deps);
  assert.equal(r2.ok, false); assert.equal(b.estado.dichos.length, 0);
});

test('el workflow existe, sin schedule, con los secretos y el reloj lo despierta a tres horas fijas', () => {
  const t = fs.readFileSync(new URL('../../.github/workflows/v3-buffer-errores.yml', import.meta.url), 'utf8');
  assert.match(t, /workflow_dispatch:/); assert.doesNotMatch(t, /^\s*schedule:/m);
  assert.match(t, /BUFFER_API_KEY: \$\{\{ secrets\.BUFFER_API_KEY \}\}/); assert.match(t, /TELEGRAM_TOKEN: \$\{\{ secrets\.TELEGRAM_TOKEN \}\}/);
  assert.match(t, /errores-de-buffer\.mjs/);
  const horas = Object.values(DISPAROS).flatMap((d) => d.ademas ?? []).filter((o) => o.archivo === 'v3-buffer-errores.yml').map((o) => o.aLasUTC).sort((x, y) => x - y);
  assert.deepEqual(horas, [2, 14, 20]);
});
