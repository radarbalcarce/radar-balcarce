// Ayudas para las pruebas del viral (pedidos, bot y panel): base SQLite con las tablas de verdad, un R2 y un GitHub de mentira. Sin red.
import { readFileSync } from 'node:fs';
import { baseDePrueba } from '../../sitio/ayuda-pruebas.mjs';

const sql = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

/** La base del sitio y el núcleo (con la tabla `virales`) más lo que suma la redacción. */
export function baseConViral() {
  const { sqlite, env } = baseDePrueba();
  for (const s of sql('../../redaccion/telegram/schema-redaccion.sql').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'))) sqlite.exec(s);
  return { sqlite, db: env.DB, env };
}

const bytes = (v) => (typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : new Uint8Array(v));

/** Un depósito R2 como el de Cloudflare (get con range, put), en un Map. */
export function r2Falso(inicial = {}) {
  const m = new Map(Object.entries(inicial).map(([k, v]) => [k, bytes(typeof v === 'object' && !(v instanceof Uint8Array) ? JSON.stringify(v) : v)]));
  return {
    m,
    async get(k, op) {
      const b = m.get(k);
      if (!b) return null;
      const r = op?.range;
      const x = r ? b.slice(r.offset, r.length != null ? r.offset + r.length : undefined) : b;
      return { size: b.length, body: x, text: async () => new TextDecoder().decode(x), arrayBuffer: async () => x.slice().buffer };
    },
    async put(k, v) { m.set(k, bytes(v instanceof ArrayBuffer ? new Uint8Array(v) : v)); },
  };
}

/** GitHub de mentira: anota cada pedido de workflow y contesta 204 (o lo que se pida). */
export function githubFalso(estado = 204) {
  const llamadas = [];
  const fetchFn = async (url, op) => { llamadas.push({ url, cuerpo: JSON.parse(op.body), auth: op.headers.Authorization }); return new Response(null, { status: estado }); };
  return { llamadas, fetchFn };
}
