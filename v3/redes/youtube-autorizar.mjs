// Saca el REFRESH TOKEN de YouTube, una sola vez, en la PC de Hernán (paso a paso en docs/3-0/YOUTUBE-DIRECTO.md). No guarda nada en archivos: imprime en la terminal sólo el refresh token.
//   YOUTUBE_CLIENT_ID=… YOUTUBE_CLIENT_SECRET=… node v3/redes/youtube-autorizar.mjs
//   (si no están en el entorno, el programa los pide por la terminal)
// Flujo de «app de escritorio» de Google con PKCE: abre el navegador, se entra con radarbalcarce@gmail.com, se elige el canal y se acepta; Google vuelve a http://127.0.0.1:<puerto> y el programa
// cambia el código por el token. Permisos: youtube.upload (subir videos) y youtube.readonly (ver el canal).
import http from 'node:http';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const PERMISOS = Object.freeze(['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly']);
const ENDPOINT_DE_AUTORIZACION = 'https://accounts.google.com/o/oauth2/v2/auth';
const ENDPOINT_DEL_TOKEN = 'https://oauth2.googleapis.com/token';

const base64url = (b) => Buffer.from(b).toString('base64url');

/** El par de PKCE: `verificador` (se guarda) y `desafio` (SHA-256, va en la dirección). */
export function parDePkce(bytes = crypto.randomBytes(48)) {
  const verificador = base64url(bytes);
  return { verificador, desafio: base64url(crypto.createHash('sha256').update(verificador).digest()) };
}

/** La dirección que se abre en el navegador. `prompt=consent` + `access_type=offline` hacen que Google entregue siempre un refresh token. */
export function direccionDeAutorizacion({ clientId, redirectUri, desafio, estado }) {
  const q = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: PERMISOS.join(' '),
    code_challenge: desafio, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', state: estado,
  });
  return `${ENDPOINT_DE_AUTORIZACION}?${q}`;
}

/** Cambia el código por los tokens. Devuelve el refresh token o tira un error claro (sin imprimir secretos). */
export async function canjearCodigo({ clientId, clientSecret, codigo, verificador, redirectUri, fetchFn = fetch }) {
  const r = await fetchFn(ENDPOINT_DEL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code: codigo, code_verifier: verificador, redirect_uri: redirectUri, grant_type: 'authorization_code' }).toString(),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`Google no dio el token (${r.status}): ${String(j?.error_description ?? j?.error ?? 'sin detalle').slice(0, 200)}`);
  if (!j?.refresh_token) throw new Error('Google no devolvió un refresh token. Revocá el acceso anterior en https://myaccount.google.com/permissions y corré el programa de nuevo.');
  return j.refresh_token;
}

function abrirNavegador(url) {
  try {
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url.replace(/&/g, '^&')], { stdio: 'ignore', detached: true }).unref();
    else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
  } catch { /* si no se puede abrir solo, queda la dirección impresa */ }
}

async function principal() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim() || (await rl.question('YOUTUBE_CLIENT_ID: ')).trim();
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim() || (await rl.question('YOUTUBE_CLIENT_SECRET: ')).trim();
  rl.close();
  if (!clientId || !clientSecret) throw new Error('faltan el ID y el secreto de cliente (los da Google Cloud, ver docs/3-0/YOUTUBE-DIRECTO.md)');

  const { verificador, desafio } = parDePkce();
  const estado = base64url(crypto.randomBytes(16));
  // El servidor se abre primero para saber el puerto y armar la dirección de vuelta.
  const servidor = http.createServer();
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const puerto = servidor.address().port;
  const redirectUri = `http://127.0.0.1:${puerto}`;
  const esperando = new Promise((resolver, rechazar) => {
    const reloj = setTimeout(() => { servidor.close(); rechazar(new Error('pasaron 5 minutos sin que se autorizara nada')); }, 5 * 60_000);
    servidor.on('request', (req, res) => {
      const u = new URL(req.url, redirectUri);
      if (u.pathname !== '/') { res.writeHead(404).end(); return; }
      const error = u.searchParams.get('error');
      const codigo = u.searchParams.get('code');
      const ok = !error && codigo && u.searchParams.get('state') === estado;
      res.writeHead(ok ? 200 : 400, { 'content-type': 'text/html; charset=utf-8' });
      res.end(ok ? '<h1>Listo.</h1><p>Ya podés cerrar esta pestaña y volver a la terminal.</p>' : '<h1>No salió.</h1><p>Volvé a la terminal.</p>');
      clearTimeout(reloj);
      servidor.close();
      ok ? resolver(codigo) : rechazar(new Error(error ? `Google devolvió «${error}»` : 'la respuesta de Google no era la esperada'));
    });
  });
  const url = direccionDeAutorizacion({ clientId, redirectUri, desafio, estado });
  console.log('Se abre el navegador. Entrá con radarbalcarce@gmail.com, elegí el canal de Radar Balcarce y aceptá los permisos.');
  console.log('Si no se abre solo, copiá esta dirección en Chrome:\n');
  console.log(`${url}\n`);
  abrirNavegador(url);
  const codigo = await esperando;
  const refresh = await canjearCodigo({ clientId, clientSecret, codigo, verificador, redirectUri });
  console.log('\nEste es el REFRESH TOKEN (copialo ahora; no se guardó en ningún archivo). Va en el secreto YOUTUBE_REFRESH_TOKEN de GitHub:\n');
  console.log(refresh);
  console.log('\nNo lo pegues en ningún chat. Cuando lo hayas cargado en GitHub, cerrá esta terminal.');
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  principal().then(() => process.exit(0), (e) => { console.error(`youtube-autorizar: ${e.message}`); process.exit(1); });
}
