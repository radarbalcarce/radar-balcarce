import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motivoDeExclusion, esPosibleAviso } from './elegir.mjs';

const ahora = new Date('2026-11-21T15:00:00Z');
const nota = (extra = {}) => ({ id: 'uw39bn4', titulo: 'Ser garante en un contrato: los riesgos legales de una firma por confianza', bajada: 'Qué implica firmar como garante.', enDosLineas: '', seccion: 'Argentina', motivo: 'nacional', medios: 6, foto: { url: 'https://radarbalcarce.com/f.jpg' }, noPublicar: null, deServicio: false, publicada: new Date(ahora - 3600_000).toISOString(), ...extra });

test('posible aviso: la marca del núcleo frena la nota para redes (posteos, repasos, reels, historias), pero una nota normal sigue', () => {
  assert.equal(motivoDeExclusion(nota(), { ahora }), null);
  assert.equal(motivoDeExclusion(nota({ posibleAviso: true }), { ahora }), 'posible-aviso');
});

test('posible aviso: el lenguaje claramente promocional también la frena; un titular común no', () => {
  assert.equal(esPosibleAviso(nota({ titulo: 'Estudio Jurídico Integral: consultá sin cargo' })), true);
  assert.equal(esPosibleAviso(nota({ bajada: 'Publirreportaje' })), true);
  assert.equal(esPosibleAviso(nota({ titulo: 'La Justicia investiga un estudio contable por estafas' })), false, 'sólo el lenguaje de aviso, no la palabra estudio');
  assert.equal(esPosibleAviso(nota({ titulo: 'Vence el plazo para el alquiler de viviendas en Balcarce' })), false);
});

test('posible aviso: lo que una persona mandó a mano (forzada) o es propia no se frena', () => {
  assert.equal(motivoDeExclusion(nota({ posibleAviso: true, forzada: true }), { ahora }), null);
  assert.equal(motivoDeExclusion(nota({ posibleAviso: true, propia: true }), { ahora }), null);
});
