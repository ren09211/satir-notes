import { error } from '../../lib/server.js';

// 第一次使用時自動建立資料表，不必手動到 Cloudflare 主控台執行 schema.sql
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, name TEXT, code_hash TEXT UNIQUE, track TEXT, created_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)',
  'CREATE TABLE IF NOT EXISTS records (user_id TEXT NOT NULL, id TEXT NOT NULL, practice TEXT NOT NULL, track TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, id))',
  'CREATE INDEX IF NOT EXISTS idx_records_user_time ON records(user_id, created_at DESC)',
  'CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_attempts_ip ON login_attempts(ip, at)',
];
let schemaReady = false;

async function ensureSchema(env) {
  if (schemaReady) return;
  if (!env.DB) throw error('找不到資料庫：請確認 wrangler.toml 的 database_id 已填好', 500);
  await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
  schemaReady = true;
}

// 擋下跨站送出的寫入請求（CSRF 防護）並統一處理錯誤
export async function onRequest(context) {
  const { request, env } = context;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const self = new URL(request.url).origin;
    if (!origin || origin !== self) return error('來源不符', 403);
  }
  try {
    await ensureSchema(env);
    return await context.next();
  } catch (e) {
    if (e instanceof Response) return e;
    console.error(e);
    return error('伺服器發生錯誤，請稍後再試', 500);
  }
}
