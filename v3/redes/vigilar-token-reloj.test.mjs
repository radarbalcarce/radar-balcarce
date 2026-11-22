// Pruebas del aviso de vencimiento del token del reloj (vigilar-token-reloj.mjs). Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerVencimiento, evaluarTokenDelReloj, vigilarTokenDelReloj } from './vigilar-token-reloj.mjs';
import { DISPAROS, dispararAcciones } from './disparar-acciones.mjs';

const AHORA = new Date('2026-12-01T12:00:00Z');
const en = (dias, horas = 0) => new Date(AHORA.getTime() + dias * 86400000 + horas * 3600000);

test('lee el encabezado de GitHub (UTC y con zona)', () => {
  assert.equal(leerVencimiento('2026-12-15 10:00:00 UTC').toISOString(), '2026-12-15T10:00:00.000Z');
  assert.equal(leerVencimiento('2026-12-15 10:00:00 -0300').toISOString(), '2026-12-15T13:00:00.000Z');
  assert.equal(leerVencimiento('basura'), null);
});

test('avisa a 14, 7, 3 y 1 días y en ningún otro día', () => {
  for (const d of [14, 7, 3, 1]) assert.match(evaluarTokenDelReloj({ estado: 200, vence: en(d, -3) }, AHORA), d === 1 ? /mañana/ : new RegExp(`en ${d} días`));
  for (const d of [30, 20, 13, 10, 5, 4, 2]) assert.equal(evaluarTokenDelReloj({ estado: 200, vence: en(d, -3) }, AHORA), null, `día ${d}`);
});

test('ya venció o dio 401: avisa; sin encabezado (no vence): no avisa', () => {
  assert.match(evaluarTokenDelReloj({ estado: 200, vence: en(0, -1) }, AHORA), /ya venció/);
  assert.match(evaluarTokenDelReloj({ estado: 401, vence: null }, AHORA), /rechazado/);
  assert.equal(evaluarTokenDelReloj({ estado: 200, vence: null }, AHORA), null);
});

const gh = (estado, encabezado) => async () => ({ status: estado, headers: { get: (k) => (k === 'github-authentication-token-expiration' ? encabezado : null) } });

test('la acción diaria consulta a GitHub, avisa por Telegram y no imprime el token', async () => {
  const avisos = [];
  const avisar = async (t) => { avisos.push(t); };
  const r = await vigilarTokenDelReloj({ GITHUB_TOKEN_ACCIONES: 'ghp_secreto' }, { fetchFn: gh(200, '2026-12-08 12:00:00 UTC'), ahora: AHORA, avisar });
  assert.equal(r.estado, 'avisado'); assert.equal(avisos.length, 1); assert.doesNotMatch(avisos[0], /ghp_secreto/);
  const r2 = await vigilarTokenDelReloj({ GITHUB_TOKEN_ACCIONES: 'x' }, { fetchFn: gh(200, null), ahora: AHORA, avisar });
  assert.equal(r2.estado, 'sin-aviso'); assert.equal(avisos.length, 1);
  await vigilarTokenDelReloj({ GITHUB_TOKEN_ACCIONES: 'x' }, { fetchFn: gh(401, null), ahora: AHORA, avisar });
  assert.equal(avisos.length, 2);
  const r3 = await vigilarTokenDelReloj({ GITHUB_TOKEN_ACCIONES: 'x' }, { fetchFn: async () => { throw new Error('red'); }, ahora: AHORA, avisar });
  assert.equal(r3.ok, false); assert.equal(avisos.length, 2, 'un tropiezo de red no avisa');
  await vigilarTokenDelReloj({}, { ahora: AHORA, avisar });
  assert.match(avisos[2], /falta el token/);
});

test('el campo ademas lo corre una vez por día (16 UTC), aunque falte el token', async () => {
  const cron = '7 10-23,0-2 * * *';
  assert.ok(DISPAROS[cron].ademas.some((o) => o.accion === 'vigilar-token-reloj' && o.aLasUTC === 16));
  let n = 0;
  const acciones = { 'vigilar-token-reloj': async () => { n += 1; return { ok: true }; } };
  const g = async () => ({ status: 204 });
  await dispararAcciones({ cron, scheduledTime: Date.UTC(2026, 11, 1, 16, 7) }, {}, { fetchFn: g, acciones });
  await dispararAcciones({ cron, scheduledTime: Date.UTC(2026, 11, 1, 17, 7) }, { GITHUB_TOKEN_ACCIONES: 'x' }, { fetchFn: g, acciones });
  assert.equal(n, 1);
});
