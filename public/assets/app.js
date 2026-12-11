// 共用：頁首頁尾、登入狀態、路徑、API、待存紀錄
(function () {
  const TRACKS = {
    parent: { id: 'parent', name: '阿晴', line: '家長線', role: '兩個孩子的媽媽', color: '#D9825B', soft: '#FCEFE4', text: '#A4532F', btn: 'btn-primary' },
    teacher: { id: 'teacher', name: '林老師', line: '教師線', role: '國中導師', color: '#6F8F6B', soft: '#EDF3E8', text: '#4F6B4B', btn: 'btn-sage' },
    adult: { id: 'adult', name: '小島', line: '一般成人線', role: '上班族', color: '#5D87AE', soft: '#EAF1F8', text: '#3F6587', btn: 'btn-sky' },
  };

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式可能無法存 */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (opts.body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    let res;
    try { res = await fetch(path, init); } catch { throw new Error('連不上伺服器，請檢查網路'); }
    let data = {};
    try { data = await res.json(); } catch { /* 非 JSON */ }
    if (!res.ok) { const e = new Error(data.error || `發生錯誤（${res.status}）`); e.status = res.status; throw e; }
    return data;
  }

  let mePromise = null;
  function me(refresh) {
    if (!mePromise || refresh) mePromise = api('/api/me').then((d) => d.user).catch(() => null);
    return mePromise;
  }

  function track() { return store.get('satir.track', null); }
  async function setTrack(id) {
    if (!TRACKS[id]) return;
    store.set('satir.track', id);
    const u = await me();
    if (u) api('/api/me', { method: 'PATCH', body: { track: id } }).catch(() => {});
  }

  function avatar(id, size = 72) {
    const s = size;
    const faces = {
      parent: `<circle cx="36" cy="36" r="34" fill="#F8D7C2" filter="url(#wc-${id}-${s})"/><path d="M18 34 Q20 14 36 14 Q52 14 54 34 Q50 24 36 24 Q22 24 18 34 Z" fill="#6B4A3A"/><circle cx="36" cy="38" r="15" fill="#FCE9DC"/><circle cx="30" cy="37" r="1.8" fill="#4A3B32"/><circle cx="42" cy="37" r="1.8" fill="#4A3B32"/><path d="M31 44 Q36 47 41 44" stroke="#C9714C" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="26" cy="42" r="3" fill="#F2A98A" opacity=".6"/><circle cx="46" cy="42" r="3" fill="#F2A98A" opacity=".6"/>`,
      teacher: `<circle cx="36" cy="36" r="34" fill="#D9E7D3" filter="url(#wc-${id}-${s})"/><path d="M20 32 Q22 16 36 16 Q50 16 52 32 L50 28 Q36 20 22 28 Z" fill="#3E3A36"/><circle cx="36" cy="38" r="15" fill="#FCE9DC"/><circle cx="30" cy="38" r="4.5" fill="none" stroke="#4A3B32" stroke-width="1.5"/><circle cx="42" cy="38" r="4.5" fill="none" stroke="#4A3B32" stroke-width="1.5"/><path d="M34.5 38 H37.5" stroke="#4A3B32" stroke-width="1.5"/><path d="M32 45 Q36 47 40 45" stroke="#C9714C" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
      adult: `<circle cx="36" cy="36" r="34" fill="#D6E4F0" filter="url(#wc-${id}-${s})"/><path d="M21 34 Q19 15 37 15 Q53 16 51 32 Q46 22 38 23 Q30 21 21 34 Z" fill="#5A4636"/><circle cx="36" cy="38" r="15" fill="#FCE9DC"/><circle cx="30" cy="37" r="1.8" fill="#4A3B32"/><circle cx="42" cy="37" r="1.8" fill="#4A3B32"/><path d="M32 45 H40" stroke="#C9714C" stroke-width="1.8" stroke-linecap="round"/>`,
    };
    return `<svg width="${s}" height="${s}" viewBox="0 0 72 72" aria-hidden="true" style="flex:none"><defs><filter id="wc-${id}-${s}"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="${id.length + 9}"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></defs>${faces[id] || faces.adult}</svg>`;
  }

  const LOGO = `<svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><defs><filter id="wcLogo"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs><circle cx="20" cy="20" r="18" fill="#F3D9C4" filter="url(#wcLogo)"/><path d="M12 22 L20 10 L28 22 Z" fill="#fff" stroke="#7FA7C9" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 22 H31" stroke="#7FA7C9" stroke-width="1.5"/><path d="M13 22 L20 33 L27 22" fill="#BFD4E6" filter="url(#wcLogo)"/></svg>`;

  function header(active) {
    const items = [
      ['map', '/map.html', '工具地圖'],
      ['articles', '/articles.html', '文章'],
      ['records', '/records.html', '我的紀錄'],
      ['class', '/class.html', '課堂模式'],
    ];
    const el = document.createElement('header');
    el.className = 'site-header';
    el.innerHTML = `<div class="wrap">
      <a class="brand" href="/">${LOGO}<span>我的薩提爾筆記</span></a>
      <button class="btn btn-ghost btn-sm menu-btn" type="button" aria-expanded="false" aria-controls="mainNav">選單</button>
      <nav class="nav" id="mainNav" aria-label="主選單">
        ${items.map(([k, href, label]) => `<a href="${href}"${k === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
        <a class="nav-login" href="/login.html" data-login>登入</a>
      </nav></div>`;
    document.body.prepend(el);
    const btn = el.querySelector('.menu-btn');
    btn.addEventListener('click', () => {
      const nav = el.querySelector('.nav');
      nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', nav.classList.contains('open'));
    });
    me().then((u) => {
      const a = el.querySelector('[data-login]');
      if (u) { a.textContent = u.name ? `${u.name.split(' ')[0]} 的筆記` : '我的帳號'; a.href = '/records.html'; }
    });
  }

  function footer() {
    const el = document.createElement('footer');
    el.className = 'site-footer';
    el.innerHTML = `<div class="wrap">
      <div style="flex:1 1 420px"><p class="hand" style="font-size:20px;color:#F4EADC">我的薩提爾筆記</p>
      <p>本站為心理教育內容，未經專業審閱，不能取代諮商或治療。</p>
      <p><a href="/safety.html">安全與倫理</a>　<a href="/about.html">關於本站與書目</a></p></div>
      <div style="flex:1 1 300px"><p style="font-weight:700;color:#F4EADC">需要有人聽你說</p>
      <p>安心專線 1925（24 小時）</p><p>生命線 1995　張老師 1980</p><p>緊急危險請撥 119 或 110</p></div></div>`;
    document.body.append(el);
  }

  function toast(msg, ms = 2800) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.append(t);
    setTimeout(() => t.remove(), ms);
  }

  // 未登入時先存在瀏覽器，登入後自動上傳
  function addPending(rec) { const list = store.get('satir.pending', []); list.push(rec); store.set('satir.pending', list); }
  async function flushPending() {
    const list = store.get('satir.pending', []);
    if (!list.length) return 0;
    const u = await me();
    if (!u) return 0;
    try {
      const r = await api('/api/records/import', { method: 'POST', body: { records: list } });
      store.del('satir.pending');
      if (r.added) toast(`剛才的 ${r.added} 筆練習已存入你的紀錄`);
      return r.added;
    } catch { return 0; }
  }

  async function syncTrack() {
    const u = await me();
    if (u && u.track) store.set('satir.track', u.track);
    else if (u && !u.track && track()) api('/api/me', { method: 'PATCH', body: { track: track() } }).catch(() => {});
  }

  function init(active) {
    header(active);
    footer();
    syncTrack();
    flushPending();
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  window.Site = { TRACKS, store, esc, api, me, track, setTrack, avatar, toast, addPending, flushPending, init, fmtDate };
})();
