import { error } from '../../lib/server.js';

// 擋下跨站送出的寫入請求（CSRF 防護）並統一處理錯誤
export async function onRequest(context) {
  const { request } = context;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const self = new URL(request.url).origin;
    if (!origin || origin !== self) return error('來源不符', 403);
  }
  try {
    return await context.next();
  } catch (e) {
    if (e instanceof Response) return e;
    console.error(e);
    return error('伺服器發生錯誤，請稍後再試', 500);
  }
}
