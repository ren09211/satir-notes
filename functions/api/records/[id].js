import { json, error, getUser } from '../../../lib/server.js';

export async function onRequestDelete({ request, env, params }) {
  const user = await getUser(env, request);
  if (!user) return error('請先登入', 401);
  const res = await env.DB.prepare('DELETE FROM records WHERE user_id = ? AND id = ?').bind(user.id, String(params.id)).run();
  if (!res.meta.changes) return error('找不到這筆紀錄', 404);
  return json({ ok: true });
}
