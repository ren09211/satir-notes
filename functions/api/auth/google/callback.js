import { parseCookies, cookie, createSession, getUser } from '../../../../lib/server.js';

function back(path, extraCookies = []) {
  const headers = new Headers({ location: path });
  headers.append('set-cookie', cookie('oauth_state', '', { maxAge: 0 }));
  for (const c of extraCookies) headers.append('set-cookie', c);
  return new Response(null, { status: 302, headers });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const saved = parseCookies(request).oauth_state || '';
  const [state, link, ret = '/records.html'] = saved.split('|');
  if (url.searchParams.get('error')) return back('/login.html?error=cancelled');
  if (!state || state !== url.searchParams.get('state')) return back('/login.html?error=state');

  // 用授權碼換取 access token
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: url.searchParams.get('code') || '',
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!tokenRes.ok) return back('/login.html?error=token');
  const { access_token } = await tokenRes.json();

  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${access_token}` },
  });
  if (!infoRes.ok) return back('/login.html?error=userinfo');
  const info = await infoRes.json();
  if (!info.sub) return back('/login.html?error=userinfo');

  const existing = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?').bind(info.sub).first();

  // 綁定模式：把 Google 加到目前用個人代碼登入的帳號
  if (link === '1') {
    const current = await getUser(env, request);
    if (!current) return back('/login.html?error=expired');
    if (existing && existing.id !== current.id) return back('/records.html?error=google_taken');
    await env.DB.prepare('UPDATE users SET google_sub = ?, email = ?, name = COALESCE(name, ?) WHERE id = ?')
      .bind(info.sub, info.email || null, info.name || null, current.id).run();
    return back('/records.html?linked=1');
  }

  let userId = existing?.id;
  if (!userId) {
    userId = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, info.sub, info.email || null, info.name || null, new Date().toISOString()).run();
  } else {
    await env.DB.prepare('UPDATE users SET email = ?, name = ? WHERE id = ?')
      .bind(info.email || null, info.name || null, userId).run();
  }
  const sid = await createSession(env, userId);
  const safeRet = ret.startsWith('/') && !ret.startsWith('//') ? ret : '/records.html';
  return back(safeRet, [sid]);
}
