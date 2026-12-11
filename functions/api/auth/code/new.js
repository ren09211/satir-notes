import { json, hmac, newPersonalCode, normalizeCode, createSession, getUser, error } from '../../../../lib/server.js';

// 產生個人代碼。未登入：建立新帳號。已登入：替目前帳號換一組新代碼（舊代碼失效）
export async function onRequestPost({ request, env }) {
  const current = await getUser(env, request);
  const code = newPersonalCode();
  const codeHash = await hmac(env, 'code:' + normalizeCode(code));

  if (current) {
    await env.DB.prepare('UPDATE users SET code_hash = ? WHERE id = ?').bind(codeHash, current.id).run();
    return json({ code });
  }

  const userId = crypto.randomUUID();
  try {
    await env.DB.prepare('INSERT INTO users (id, code_hash, created_at) VALUES (?, ?, ?)')
      .bind(userId, codeHash, new Date().toISOString()).run();
  } catch {
    return error('產生代碼失敗，請再試一次', 500);
  }
  const sid = await createSession(env, userId);
  return json({ code }, 200, { 'set-cookie': sid });
}
