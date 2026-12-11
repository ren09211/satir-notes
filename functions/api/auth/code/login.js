import { json, error, hmac, normalizeCode, createSession, readJson } from '../../../../lib/server.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const since = Date.now() - WINDOW_MS;
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?').bind(ip, since).first();
  if (n >= MAX_FAILS) return error('嘗試次數太多，請 15 分鐘後再試', 429);

  const body = await readJson(request, 2000);
  const code = normalizeCode(body.code);
  if (code.length !== 12) return error('代碼格式不對，應該是 12 個字元，例如 ABCD-EFGH-JKMN');

  const user = await env.DB.prepare('SELECT id FROM users WHERE code_hash = ?').bind(await hmac(env, 'code:' + code)).first();
  if (!user) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, Date.now()),
      env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(since),
    ]);
    return error('找不到這組代碼，請再檢查一次', 401);
  }
  const sid = await createSession(env, user.id);
  return json({ ok: true }, 200, { 'set-cookie': sid });
}
