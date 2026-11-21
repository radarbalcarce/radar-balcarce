// Sólo LEE de Buffer (nunca publica ni borra): canales y los posteos recientes de cada uno con su estado y error. 21/11/2026: YouTube no mostraba nada y no se sabía si Buffer los había publicado.
// Uso: BUFFER_API_KEY=... node v3/redes/consultar-buffer.mjs   (el workflow «Radar 3.0: consultar Buffer»). Nunca imprime la clave.
import { pedir, canales } from '../../redes/buffer.mjs';

const ver = (x) => JSON.stringify(x, null, 0);
const lista = (await canales()).canales ?? [];
console.log('canales:', ver(lista));
const campos = await pedir('query { __schema { queryType { fields { name args { name type { name kind ofType { name kind ofType { name kind } } } } } } } }');
const q = campos.datos?.__schema?.queryType?.fields ?? [];
console.log('consultas disponibles:', q.map((f) => `${f.name}(${(f.args ?? []).map((a) => a.name).join(',')})`).join(' | '));
const org = await pedir('query { account { organizations { id name } } }');
const orgId = org.datos?.account?.organizations?.[0]?.id;
console.log('organización:', orgId ? 'ok' : 'no encontrada');
if (orgId && q.some((f) => f.name === 'posts')) {
  const t = await pedir('query { __type(name: "PostsInput") { inputFields { name type { name kind ofType { name kind } } } } }');
  console.log('PostsInput:', ver(t.datos?.__type?.inputFields?.map((f) => f.name)));
  const t2 = await pedir('query { __type(name: "Post") { fields { name } } }');
  console.log('campos de Post:', ver(t2.datos?.__type?.fields?.map((f) => f.name)));
  const campos2 = (t2.datos?.__type?.fields ?? []).map((f) => f.name).filter((n) => ['id', 'status', 'text', 'channelId', 'service', 'dueAt', 'sentAt', 'createdAt', 'error', 'errorMessage', 'externalLink', 'statusMessage'].includes(n));
  const sel = campos2.length ? campos2.join(' ') : 'id status';
  const tipoError = await pedir('query { __type(name: "PostPublishingError") { fields { name } } }');
  const camposError = (tipoError.datos?.__type?.fields ?? []).map((f) => f.name);
  console.log('campos del error:', ver(camposError));
  const filtro = await pedir('query { __type(name: "PostsFilter") { inputFields { name } } }');
  console.log('PostsFilter:', ver(filtro.datos?.__type?.inputFields?.map((f) => f.name)));
  const selSinError = sel.split(' ').filter((n) => n !== 'error').join(' ');
  const selError = camposError.includes('message') ? ' error { message }' : (camposError.length ? ` error { ${camposError[0]} }` : '');
  const ids = lista.filter((c) => ['youtube', 'tiktok', 'twitter'].includes(c.servicio)).map((c) => c.id);
  const intentos = [`{ organizationId: "${orgId}", filter: { channelIds: [${ids.map((x) => '"' + x + '"').join(',')}] } }`, `{ organizationId: "${orgId}" }`];
  for (const forma of intentos) {
    const r = await pedir(`query { posts(input: ${forma}, first: 100) { edges { node { ${selSinError}${selError} } } } }`);
    const nodos = (r.datos?.posts?.edges ?? []).map((e) => e.node); const cuenta = {}; for (const n of nodos) { const k = `${(n.createdAt ?? '').slice(0, 10)} ${(lista.find((c) => c.id === n.channelId) ?? {}).servicio} ${n.status}`; cuenta[k] = (cuenta[k] ?? 0) + 1; } console.log('resumen:', ver(cuenta)); console.log('posts:', r.ok ? ver(nodos.map((x) => ({ s: x.status, c: x.channelId.slice(-4), t: (x.text ?? '').slice(0, 40), e: x.error?.message?.slice(0, 60) }))) : r.motivo);
    if (r.ok) break;
  }
}
