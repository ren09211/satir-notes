import { json, error, getUser, publicUser, readJson, destroySession, TRACKS } from '../../lib/server.js';

export async function onRequestGet({ request, env }) {
  const user = await getUser(env, request);
  return json({ user: user ? publicUser(user) : null });
}

// 更新偏好的學習路徑
export async function onRequestPatch({ request, env }) {
  const user = await getUser(env, request);
  if (!user) return error('請先登入', 401);
  const body = await readJson(request, 2000);
  if (!TRACKS.includes(body.track)) return error('路徑不正確');
  await env.DB.prepare('UPDATE users SET track = ? WHERE id = ?').bind(body.track, user.id).run();
  return json({ user: publicUser({ ...user, track: body.track }) });
}

// 刪除帳號與全部紀錄
export async function onRequestDelete({ request, env }) {
  const user = await getUser(env, request);
  if (!user) return error('請先登入', 401);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM records WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': await destroySession(env, request) });
}
