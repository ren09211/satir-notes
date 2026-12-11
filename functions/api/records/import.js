import { json, error, getUser, readJson, cleanRecord } from '../../../lib/server.js';

// 匯入多筆紀錄。相同 id 的紀錄會略過，不會重複寫入
export async function onRequestPost({ request, env }) {
  const user = await getUser(env, request);
  if (!user) return error('請先登入', 401);
  const body = await readJson(request, 5_000_000);
  const list = Array.isArray(body) ? body : body.records;
  if (!Array.isArray(list)) return error('找不到紀錄清單');
  if (list.length > 5000) return error('一次最多匯入 5000 筆');

  const clean = [];
  let invalid = 0;
  for (const r of list) {
    const c = cleanRecord(r);
    if (c) clean.push(c); else invalid++;
  }
  let added = 0;
  for (let i = 0; i < clean.length; i += 50) {
    const batch = clean.slice(i, i + 50).map((r) =>
      env.DB.prepare('INSERT OR IGNORE INTO records (user_id, id, practice, track, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(user.id, r.id, r.practice, r.track, r.content, r.createdAt)
    );
    const results = await env.DB.batch(batch);
    for (const res of results) added += res.meta.changes || 0;
  }
  return json({ added, skipped: clean.length - added, invalid });
}
