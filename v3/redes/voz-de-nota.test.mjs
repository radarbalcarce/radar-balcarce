// La voz de una nota propia en video (21/11/2026): 'locutora' por defecto o 'mia' (la de Hernán). Nunca otra voz, nunca sin audio: con 'mia' o un valor inválido la máquina NO arma el video y se avisa una sola vez.
// Sin red, sin voz y sin IA.
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { baseDePrueba } from './ayuda-pruebas.mjs';
import { vozDeLaNota, sinAvisoDeLaNota, sePuedeArmarSola, normalizarVoz, VOCES_DE_NOTA } from './voz-de-nota.mjs';
import { propiasConReel, propiasConVozAjena, proximaNotaConReel } from './piezas-carruseles.mjs';
import { planear, avisarVozPropia } from './piezas-plan.mjs';

const AHORA = new Date('2026-11-19T15:00:00.000Z'); // jueves 12:00 de Balcarce
const FOTOS = [1, 2].map((n) => ({ url: `https://radarbalcarce.com/fotos-notas/x-${n}.jpg`, credito: `Foto ${n}`, pendiente: false }));
const PEDIDO = { confirmada: true, forzada: true, pedida: AHORA.toISOString(), lista: ['reel'] };

function conColumnasDelBot(sqlite) {
  const sql = readFileSync(new URL('../redaccion/telegram/schema-redaccion.sql', import.meta.url), 'utf8');
  for (const s of sql.split(String.fromCharCode(10)).map((l) => l.trim()).filter((l) => l && !l.startsWith('--'))) sqlite.exec(s);
}
function propia(sqlite, id, redes) {
  const creada = new Date(AHORA.getTime() - 30 * 60_000).toISOString();
  sqlite.prepare("INSERT INTO notas (id, historia_id, creada, titulo, bajada, cuerpo, seccion, estado, foto, origen, slug, publicada_en, redes) VALUES (?, ?, ?, ?, 'La bajada.', '[\"p\"]', 'Balcarce', 'publicada', ?, 'redaccion', ?, ?, ?)")
    .run(id, `redaccion-${id}`, creada, `Se inauguró la sala ${id}`, JSON.stringify(FOTOS), `slug-${id}`, creada, JSON.stringify(redes));
}

test('vozDeLaNota: sin dato es la locutora; «mia» es la de Hernán; cualquier otra cosa es inválida (nunca se lee como locutora)', () => {
  assert.deepEqual(VOCES_DE_NOTA, ['locutora', 'locutor', 'mia']);
  assert.equal(vozDeLaNota({ voz: 'locutor' }), 'locutor');
  assert.equal(sePuedeArmarSola({ voz: 'locutor' }), true);
  assert.deepEqual(normalizarVoz({ voz: 'locutor', sinAviso: true }), { voz: 'locutor' });
  assert.equal(vozDeLaNota(null), 'locutora');
  assert.equal(vozDeLaNota({}), 'locutora');
  assert.equal(vozDeLaNota({ voz: 'locutora' }), 'locutora');
  assert.equal(vozDeLaNota({ voz: 'mia' }), 'mia');
  for (const mala of ['Mia', 'hernan', 'otra', 0, true]) assert.equal(vozDeLaNota({ voz: mala }), null, String(mala));
  assert.equal(sePuedeArmarSola({ voz: 'locutora' }), true);
  assert.equal(sePuedeArmarSola({ voz: 'mia' }), false);
  assert.equal(sePuedeArmarSola({ voz: 'xx' }), false);
});

test('sinAviso sólo vale con la voz de Hernán y a propósito; con la locutora el aviso es obligatorio', () => {
  assert.equal(sinAvisoDeLaNota({ voz: 'mia', sinAviso: true }), true);
  assert.equal(sinAvisoDeLaNota({ voz: 'mia' }), false);
  assert.equal(sinAvisoDeLaNota({ voz: 'locutora', sinAviso: true }), false);
  assert.equal(sinAvisoDeLaNota({ sinAviso: true }), false);
  assert.deepEqual(normalizarVoz({}), { voz: 'locutora' });
  assert.deepEqual(normalizarVoz({ voz: 'locutora', sinAviso: true }), { voz: 'locutora' });
  assert.deepEqual(normalizarVoz({ voz: 'mia', sinAviso: 'si' }), { voz: 'mia', sinAviso: true });
  assert.deepEqual(normalizarVoz({ voz: 'mia' }), { voz: 'mia' });
  assert.deepEqual(normalizarVoz({ voz: 'otra' }), { error: 'voz' });
});

test('propiasConReel: la locutora (o sin dato) sale sola; la voz de Hernán o una inválida NO, y quedan aparte', () => {
  const base = { titulo: 'Una nota', publicada: new Date(AHORA.getTime() - 3600_000).toISOString(), fotos: FOTOS, fotosDelPanel: FOTOS };
  const notas = [{ ...base, id: 'a', redes: PEDIDO }, { ...base, id: 'b', redes: { ...PEDIDO, voz: 'locutora' } }, { ...base, id: 'c', redes: { ...PEDIDO, voz: 'mia' } }, { ...base, id: 'd', redes: { ...PEDIDO, voz: 'rara' } }];
  assert.deepEqual(propiasConReel(notas, { ahora: AHORA }).map((n) => n.id).sort(), ['a', 'b']);
  assert.deepEqual(propiasConVozAjena(notas, { ahora: AHORA }).map((n) => n.id).sort(), ['c', 'd']);
  // también con «historia» sola
  assert.equal(propiasConReel([{ ...base, id: 'h', redes: { ...PEDIDO, lista: ['historia'], voz: 'mia' } }], { ahora: AHORA }).length, 0);
});

test('el plan: una nota con voz «mia» nunca se arma sola (ni cae a la locutora ni sale sin audio) y se pide el aviso; la de locutora sale como siempre', async () => {
  const { DB, sqlite } = baseDePrueba();
  conColumnasDelBot(sqlite);
  propia(sqlite, 'pmia', { ...PEDIDO, voz: 'mia' });
  const sig = await proximaNotaConReel({ DB }, { ahora: AHORA, simulado: true });
  assert.ok(sig.motivo, 'no hay nota para armar');
  assert.equal(sig.pieza, undefined);
  assert.deepEqual(sig.esperanVoz.map((e) => [e.id, e.voz]), [['pmia', 'mia']]);
  const plan = await planear({ DB }, { ahora: AHORA, simulado: true, solo: ['reel-nota'] });
  assert.equal(plan.piezas.length, 0, 'ninguna pieza con la voz de la locutora');
  assert.deepEqual(plan.avisos.filter((a) => a.motivo === 'voz-propia-sin-audio').map((a) => a.nota), ['pmia']);
  // con una de locutora al lado, sale esa y la otra sigue esperando
  propia(sqlite, 'ploc', { ...PEDIDO, voz: 'locutora' });
  const plan2 = await planear({ DB }, { ahora: AHORA, simulado: true, solo: ['reel-nota'] });
  assert.deepEqual(plan2.piezas.map((p) => p.id), ['reel-nota-ploc']);
  assert.deepEqual(plan2.avisos.filter((a) => a.motivo === 'voz-propia-sin-audio').map((a) => a.nota), ['pmia']);
});

test('avisarVozPropia: avisa una sola vez por nota, dice que no sale con la locutora y no marca nada si Telegram falla', async () => {
  const { DB, sqlite } = baseDePrueba();
  conColumnasDelBot(sqlite);
  propia(sqlite, 'pmia', { ...PEDIDO, voz: 'mia' });
  const avisos = [{ pieza: 'reel-nota-pmia', motivo: 'voz-propia-sin-audio', nota: 'pmia', titulo: 'Una nota de prueba', voz: 'mia' }];
  const dichos = [];
  assert.equal(await avisarVozPropia({ DB }, avisos, { avisar: async () => false, ahora: AHORA }), 0, 'Telegram falló: no se cuenta');
  assert.equal(JSON.parse(sqlite.prepare("SELECT redes FROM notas WHERE id = 'pmia'").get().redes).avisoVoz, undefined);
  assert.equal(await avisarVozPropia({ DB }, avisos, { avisar: async (t) => { dichos.push(t); return true; }, ahora: AHORA }), 1);
  assert.match(dichos[0], /Una nota de prueba/);
  assert.match(dichos[0], /TU voz/);
  assert.match(dichos[0], /NO sale con la locutora/);
  assert.equal(await avisarVozPropia({ DB }, avisos, { avisar: async (t) => { dichos.push(t); return true; }, ahora: AHORA }), 0, 'la segunda vez no repite');
  assert.equal(dichos.length, 1);
  const redes = JSON.parse(sqlite.prepare("SELECT redes FROM notas WHERE id = 'pmia'").get().redes);
  assert.equal(redes.voz, 'mia', 'el aviso no pisa lo demás de redes');
  assert.equal(redes.avisoVoz, AHORA.toISOString());
  assert.equal(await avisarVozPropia({ DB }, avisos, { avisar: null }), 0);
});
