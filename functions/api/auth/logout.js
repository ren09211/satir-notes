import { json, destroySession } from '../../../lib/server.js';

export async function onRequestPost({ request, env }) {
  const clear = await destroySession(env, request);
  return json({ ok: true }, 200, { 'set-cookie': clear });
}
