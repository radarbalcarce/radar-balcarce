// Publicaciones programadas (programadas.mjs, 5/12/2026): nota a su hora, reel en la vuelta siguiente, avisos, reintentos y vencidas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { baseDePrueba } from './ayuda-pruebas.mjs';
import { correrProgramadas, direccionDeNota, VENCE_HORAS } from './programadas.mjs';
import { crearRedes } from './redes.mjs';
import { sqlDeProgramada, horaABalcarceUTC } from './scripts/programar.mjs';

test('programar.mjs: la hora es de Balcarce, no acepta horas pasadas, de madrugada ni piezas que no existen', () => {
  assert.equal(horaABalcarceUTC('2026-12-06 21:30'), '2026-12-07T00:30:00.000Z');
  const ahora = new Date('2026-12-05T12:00:00Z');
  assert.match(sqlDeProgramada({ cuando: '2026-12-06 21:30', pieza: 'lobo-viral-cielo', ahora }), /INSERT INTO programadas .*'2026-12-07T00:30:00.000Z', NULL, 'lobo-viral-cielo'/);
  assert.throws(() => sqlDeProgramada({ cuando: '2026-12-01 21:30', nota: 'x', ahora }), /ya pasó/);
  assert.throws(() => sqlDeProgramada({ cuando: '2026-12-06 05:00', nota: 'x', ahora }), /no da vueltas/);
  assert.throws(() => sqlDeProgramada({ cuando: '2026-12-06 21:30', pieza: 'no-existe', ahora }), /no existe/);
  assert.throws(() => sqlDeProgramada({ cuando: '2026-12-06 21:30', ahora }), /falta/);
});

const HORA = new Date('2026-12-06T00:30:00Z'); // 21:30 en Balcarce

function montar() {
  const { sqlite, DB } = baseDePrueba();
  // Las columnas de las notas propias (origen, slug, firma…) las suma el esquema de la redacción, como en producción.
  for (const s of readFileSync(new URL('../redaccion/telegram/schema-redaccion.sql', import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'))) sqlite.exec(s);
  sqlite.prepare("INSERT INTO notas (id, historia_id, creada, titulo, bajada, cuerpo, seccion, estado, origen, slug, ficha, redes) VALUES (?, 'redaccion-rprue01', ?, ?, 'Bajada.', '[\"p\"]', 'Balcarce', 'borrador', 'redaccion', ?, '{}', '{}')")
    .run('rprue01', '2026-12-05T10:00:00Z', 'Título nuevo de la nota', 'titulo-viejo');
  const programar = (cuando, nota, pieza) => sqlite.prepare("INSERT INTO programadas (cuando, nota_id, pieza, creada, actualizada) VALUES (?, ?, ?, 'x', 'x')").run(cuando, nota, pieza);
  const avisos = [];
  const github = [];
  const fetchFn = async (url, o) => { github.push({ url, cuerpo: JSON.parse(o.body) }); return { status: 204 }; };
  const env = { DB, GITHUB_TOKEN_ACCIONES: 'tok' };
  const correr = (ahora, extra = {}) => correrProgramadas(env, { ahora, fetchFn, avisar: async (t) => { avisos.push(t); }, ...extra });
  const fila = (id = 1) => sqlite.prepare('SELECT * FROM programadas WHERE id = ?').get(id);
  return { sqlite, env, programar, avisos, github, correr, fila };
}

test('antes de su hora no hace nada', async () => {
  const m = montar();
  m.programar('2026-12-06T00:30:00Z', 'rprue01', 'pieza-x');
  assert.deepEqual(await m.correr(new Date('2026-12-06T00:15:00Z')), []);
  assert.equal(m.fila().estado, 'pendiente');
});

test('a su hora publica la nota con la dirección del título de ahora, y el reel sale en la vuelta siguiente', async () => {
  const m = montar();
  m.programar('2026-12-06T00:30:00Z', 'rprue01', 'pieza-x');
  await m.correr(HORA);
  const nota = m.sqlite.prepare("SELECT estado, slug FROM notas WHERE id = 'rprue01'").get();
  assert.equal(nota.estado, 'publicada');
  assert.equal(nota.slug, 'titulo-nuevo-de-la-nota');
  assert.equal(m.sqlite.prepare("SELECT slug FROM sitio_notas WHERE id = 'rprue01'").get().slug, 'titulo-nuevo-de-la-nota');
  assert.equal(m.fila().estado, 'nota-publicada');
  assert.equal(m.github.length, 0, 'el reel no se pide en la misma vuelta');
  assert.match(m.avisos[0], new RegExp(direccionDeNota('titulo-nuevo-de-la-nota', 'rprue01').replace(/[.?]/g, '\\$&')));

  await m.correr(new Date(HORA.getTime() + 15 * 60e3));
  assert.equal(m.github.length, 1);
  assert.match(m.github[0].url, /v3-reel-a-mano\.yml\/dispatches$/);
  assert.deepEqual(m.github[0].cuerpo.inputs, { publicar: 'si', pieza: 'pieza-x' });
  assert.equal(m.fila().estado, 'hecha');
  await m.correr(new Date(HORA.getTime() + 30 * 60e3));
  assert.equal(m.github.length, 1, 'no se pide dos veces');
});

test('sólo reel (sin nota): lo pide a su hora', async () => {
  const m = montar();
  m.programar('2026-12-06T00:30:00Z', null, 'viral-y');
  await m.correr(HORA);
  assert.equal(m.github.length, 1);
  assert.equal(m.fila().estado, 'hecha');
});

test('GitHub que no responde: reintenta y al tercer intento avisa el error', async () => {
  const m = montar();
  m.programar('2026-12-06T00:30:00Z', null, 'viral-y');
  const caido = async () => ({ status: 503 });
  for (let i = 0; i < 3; i++) await m.correr(new Date(HORA.getTime() + i * 15 * 60e3), { fetchFn: caido });
  assert.equal(m.fila().estado, 'error');
  assert.equal(m.fila().intentos, 3);
  assert.equal(m.avisos.length, 1);
  assert.match(m.avisos[0], /viral-y/);
});

test(`lo que tenía que salir hace más de ${VENCE_HORAS} horas no sale y se avisa`, async () => {
  const m = montar();
  m.programar('2026-12-05T12:00:00Z', 'rprue01', 'pieza-x');
  await m.correr(HORA);
  assert.equal(m.fila().estado, 'vencida');
  assert.equal(m.sqlite.prepare("SELECT estado FROM notas WHERE id = 'rprue01'").get().estado, 'borrador');
  assert.match(m.avisos[0], /no salió/);
});

test('una nota que ya se publicó a mano cuenta como hecha y sigue con el reel', async () => {
  const m = montar();
  m.sqlite.prepare("UPDATE notas SET estado = 'publicada' WHERE id = 'rprue01'").run();
  m.programar('2026-12-06T00:30:00Z', 'rprue01', 'pieza-x');
  await m.correr(HORA);
  assert.equal(m.fila().estado, 'nota-publicada');
});

test('el Worker corre las programadas en la vuelta de 15 minutos (no en los crons de disparo)', async () => {
  const m = montar();
  m.programar('2026-12-06T00:30:00Z', null, 'viral-y');
  const redes = crearRedes({ ahora: () => HORA, fetchFn: async () => ({ ok: true, status: 204, json: async () => ({}), text: async () => '' }), fetchGithub: async (u, o) => { m.github.push({ url: u, cuerpo: JSON.parse(o.body) }); return { status: 204 }; } });
  await redes.programado({ cron: '*/15 0,10-23 * * *', scheduledTime: HORA.getTime() }, { ...m.env, REDES_ACTIVAS: 'no' }).catch(() => {});
  assert.equal(m.fila().estado, 'hecha');
});
