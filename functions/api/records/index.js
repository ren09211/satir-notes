import { json, error, getUser, readJson, cleanRecord, rowToRecord, PRACTICES } from '../../../lib/server.js';

async function needUser(env, request) {
  const user = await getUser(env, request);
  if (!user) throw error('請先登入', 401);
  return user;
}

// 列出自己的紀錄，可用 ?practice= 篩選
export async function onRequestGet({ request, env }) {
  const user = await needUser(env, request);
  const practice = new URL(request.url).searchParams.get('practice');
  let stmt;
  if (practice && PRACTICES.includes(practice)) {
    stmt = env.DB.prepare('SELECT * FROM records WHERE user_id = ? AND practice = ? ORDER BY created_at DESC LIMIT 2000').bind(user.id, practice);
  } else {
    stmt = env.DB.prepare('SELECT * FROM records WHERE user_id = ? ORDER BY created_at DESC LIMIT 2000').bind(user.id);
  }
  const { results } = await stmt.all();
  return json({ records: results.map(rowToRecord) });
}

// 新增一筆紀錄
export async function onRequestPost({ request, env }) {
  const user = await needUser(env, request);
  const rec = cleanRecord(await readJson(request, 50000));
  if (!rec) return error('紀錄格式不正確');
  await env.DB.prepare('INSERT OR REPLACE INTO records (user_id, id, practice, track, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(user.id, rec.id, rec.practice, rec.track, rec.content, rec.createdAt).run();
  return json({ record: rowToRecord({ ...rec, created_at: rec.createdAt }) }, 201);
}

// 刪除全部紀錄（需帶 {"confirm":"DELETE_ALL"}）
export async function onRequestDelete({ request, env }) {
  const user = await needUser(env, request);
  const body = await readJson(request, 2000);
  if (body.confirm !== 'DELETE_ALL') return error('需要確認才能刪除全部');
  await env.DB.prepare('DELETE FROM records WHERE user_id = ?').bind(user.id).run();
  return json({ ok: true });
}
