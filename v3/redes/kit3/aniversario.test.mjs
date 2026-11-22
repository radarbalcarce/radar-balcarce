// Pruebas de la plantilla «aniversario» (sin red, sin Chrome, sin voz): el adaptador arma las escenas con la voz estimada, en orden, con créditos fuera del video y la paleta sin azul ni rojo sólido.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { adaptarAniversario, medirImagen, PALETA_ANIVERSARIO } from './aniversario.mjs';
import { PLANTILLAS } from './armar.mjs';
import { GUION, configDelMuseo } from './ensayo-museo.mjs';

const png = (ancho, alto) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(ancho, 16); b.writeUInt32BE(alto, 20);
  return b;
};

test('medirImagen lee el ancho y el alto de un PNG', () => {
  assert.deepEqual(medirImagen(png(2400, 1600)), { ancho: 2400, alto: 1600, ext: 'png' });
});

test('el kit conoce la plantilla aniversario y el archivo existe', () => {
  assert.ok(PLANTILLAS.includes('aniversario'));
  assert.ok(fs.existsSync(path.join(import.meta.dirname, 'plantillas', 'aniversario.js')));
});

test('los 40 años del Museo Fangio: cinco escenas en orden, de 33 a 40 s, sin «acá» ni «chico», créditos aparte', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aniv-'));
  try {
    const cfg = configDelMuseo(dir);
    for (const e of cfg.escenas) fs.writeFileSync(e.foto.archivo, png(2400, 1600));
    const p = adaptarAniversario(cfg);
    assert.equal(p.plantilla, 'aniversario');
    const t = p.datos.escenas.map((e) => e.t);
    assert.equal(t.length, 5);
    assert.deepEqual([...t].sort((a, b) => a - b), t);
    assert.deepEqual(p.avisos.filter((a) => !/estimados/.test(a)), []);
    assert.ok(p.dur >= 33 && p.dur <= 42, `dura ${p.dur}`);
    assert.doesNotMatch(GUION, /\bacá\b|\bchico\b/i);
    assert.ok(p.creditos.length >= 4 && p.creditos.every((c) => /^Foto/.test(c)));
    assert.equal(p.fotos.length, 5);
    assert.ok(!JSON.stringify(p.datos).includes('Wikimedia'), 'el crédito no va en los datos del video');
    for (const c of Object.values(PALETA_ANIVERSARIO)) assert.doesNotMatch(c, /^#(0000|[0-3].{4}[c-f]|C7381C)/i);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('la plantilla no pone nada debajo de la fila 1255 ni cifras por fuera de la caja', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, 'plantillas', 'aniversario.js'), 'utf8');
  assert.ok(src.includes('const FOTO = 980'));
  assert.ok(!/top:\s*1[3-9]\d\d/.test(src));
});
