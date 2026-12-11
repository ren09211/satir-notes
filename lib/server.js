// 後端共用工具
export const PRACTICES = ['weather', 'posture', 'iceberg', 'congruence', 'curious'];
export const TRACKS = ['parent', 'teacher', 'adult'];
const SESSION_DAYS = 60;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function error(message, status = 400) {
  return json({ error: message }, status);
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmac(env, message) {
  const secret = env.APP_SECRET;
  if (!secret) throw new Error('APP_SECRET is not set');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
}

export function randomToken(bytes = 32) {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...arr)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function newPersonalCode() {
  const arr = crypto.getRandomValues(new Uint8Array(12));
  let s = '';
  for (const b of arr) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

export function normalizeCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function parseCookies(request) {
  const out = {};
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookie(name, value, { maxAge, httpOnly = true, path = '/' } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${path}; Secure; SameSite=Lax`;
  if (httpOnly) c += '; HttpOnly';
  if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
  return c;
}

export async function createSession(env, userId) {
  const token = randomToken(32);
  const now = Date.now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await hmac(env, 'session:' + token), userId, new Date(now).toISOString(), now + SESSION_DAYS * 864e5)
    .run();
  return cookie('sid', token, { maxAge: SESSION_DAYS * 86400 });
}

export async function getUser(env, request) {
  const token = parseCookies(request).sid;
  if (!token) return null;
  const hash = await hmac(env, 'session:' + token);
  const row = await env.DB.prepare(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  ).bind(hash, Date.now()).first();
  return row || null;
}

export async function destroySession(env, request) {
  const token = parseCookies(request).sid;
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hmac(env, 'session:' + token)).run();
  return cookie('sid', '', { maxAge: 0 });
}

export function publicUser(u) {
  return {
    id: u.id,
    name: u.name || null,
    email: u.email || null,
    track: u.track || null,
    google: !!u.google_sub,
    hasCode: !!u.code_hash,
    createdAt: u.created_at,
  };
}

export async function readJson(request, maxBytes = 2_000_000) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > maxBytes) throw error('資料太大', 413);
  const text = await request.text();
  if (text.length > maxBytes) throw error('資料太大', 413);
  try { return JSON.parse(text || '{}'); } catch { throw error('格式錯誤'); }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 檢查並整理一筆紀錄；不合格回傳 null
export function cleanRecord(r) {
  if (!r || typeof r !== 'object') return null;
  if (!PRACTICES.includes(r.practice) || !TRACKS.includes(r.track)) return null;
  let content = r.content;
  if (typeof content === 'string') { try { content = JSON.parse(content); } catch { return null; } }
  if (!content || typeof content !== 'object' || Array.isArray(content)) return null;
  const contentText = JSON.stringify(content);
  if (contentText.length > 20000) return null;
  const id = typeof r.id === 'string' && UUID_RE.test(r.id) ? r.id.toLowerCase() : crypto.randomUUID();
  let createdAt = new Date().toISOString();
  if (r.createdAt && !Number.isNaN(Date.parse(r.createdAt))) createdAt = new Date(r.createdAt).toISOString();
  return { id, practice: r.practice, track: r.track, content: contentText, createdAt };
}

export function rowToRecord(row) {
  let content = {};
  try { content = JSON.parse(row.content); } catch { /* keep empty */ }
  return { id: row.id, practice: row.practice, track: row.track, content, createdAt: row.created_at };
}
