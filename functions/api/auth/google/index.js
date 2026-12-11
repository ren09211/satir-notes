import { randomToken, cookie, error } from '../../../../lib/server.js';

// 轉到 Google 登入頁。?link=1 代表把 Google 綁到目前登入的帳號；?return=/records.html 為登入後回到的頁面
export async function onRequestGet({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) return error('尚未設定 GOOGLE_CLIENT_ID', 500);
  const url = new URL(request.url);
  const state = randomToken(24);
  const link = url.searchParams.get('link') === '1' ? '1' : '0';
  let ret = url.searchParams.get('return') || '/records.html';
  if (!ret.startsWith('/') || ret.startsWith('//')) ret = '/records.html';

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  const headers = new Headers({ location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  headers.append('set-cookie', cookie('oauth_state', `${state}|${link}|${ret}`, { maxAge: 600 }));
  return new Response(null, { status: 302, headers });
}
