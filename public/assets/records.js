// 我的紀錄：帳號、路徑、紀錄列表、匯出匯入、刪除
(function () {
  const { esc, api, TRACKS } = Site;
  Site.init('records');
  const page = document.getElementById('page');
  const params = new URLSearchParams(location.search);
  let records = [];
  let filter = { practice: '', q: '' };

  const pName = (id) => (window.PRACTICES[id] ? window.PRACTICES[id].name : id);

  async function start() {
    const u = await Site.me();
    if (!u) {
      page.innerHTML = `<div class="card" style="max-width:640px;margin:20px auto;text-align:center">
        <h1>我的紀錄</h1><p class="muted">登入後，你做過的每一次練習都會存在這裡，換裝置也找得到。</p>
        <a class="btn btn-primary" href="/login.html?return=/records.html">登入或產生個人代碼</a></div>`;
      return;
    }
    await Site.flushPending();
    try { records = (await api('/api/records')).records; } catch (e) { records = []; Site.toast(e.message); }
    render(u);
  }

  function filtered() {
    const q = filter.q.trim().toLowerCase();
    return records.filter((r) => (!filter.practice || r.practice === filter.practice) &&
      (!q || JSON.stringify(r.content.summary || '').toLowerCase().includes(q)));
  }

  function render(u) {
    const cur = Site.track();
    const notices = [];
    if (params.get('linked')) notices.push('<p class="notice ok">已綁定 Google 帳號，之後可以直接用 Google 登入。</p>');
    if (params.get('error') === 'google_taken') notices.push('<p class="notice err">這個 Google 帳號已經被另一個帳號使用，無法綁定。</p>');
    if (!u.google) notices.push('<p class="notice">你目前用個人代碼登入。代碼弄丟就找不回紀錄，建議綁定 Google，或定期匯出 JSON 備份。</p>');

    page.innerHTML = `
      <h1>我的紀錄</h1>
      ${notices.join('')}
      <div class="grid" style="margin:22px 0 32px">
        <section class="card">
          <h2 style="font-size:22px">我的帳號</h2>
          <p style="margin:0 0 6px">${u.name ? esc(u.name) : '匿名練習者'}${u.email ? `<br><span class="small">${esc(u.email)}</span>` : ''}</p>
          <p class="small">Google：${u.google ? '已綁定' : '未綁定'}　個人代碼：${u.hasCode ? '已設定' : '未設定'}</p>
          <div class="actions">
            ${u.google ? '' : '<a class="btn btn-dark btn-sm" href="/api/auth/google?link=1">綁定 Google</a>'}
            <button class="btn btn-ghost btn-sm" type="button" id="codeBtn">${u.hasCode ? '換一組新代碼' : '產生個人代碼'}</button>
            <button class="btn btn-link btn-sm" type="button" id="logoutBtn">登出</button>
          </div>
          <div id="codeOut"></div>
        </section>
        <section class="card">
          <h2 style="font-size:22px">我的路徑</h2>
          <p class="small">練習裡的故事和例子，會換成這位主角的情境。</p>
          <div class="track-switch" role="group" aria-label="選擇路徑">${Object.values(TRACKS).map((t) => `<button class="chip" type="button" data-track="${t.id}" aria-pressed="${cur === t.id}">${t.line}・${t.name}</button>`).join('')}</div>
        </section>
      </div>

      <section>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px">
          <h2 style="margin:0">練習紀錄 <span class="small">共 ${records.length} 筆</span></h2>
          <div class="rec-tools">
            <button class="btn btn-ghost btn-sm" type="button" id="csvBtn">匯出 CSV</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jsonBtn">匯出 JSON</button>
            <label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">匯入檔案</label>
            <input type="file" id="importFile" accept=".json,.csv,application/json,text/csv" class="sr-only">
          </div>
        </div>
        <div class="rec-tools" style="margin-bottom:16px">
          <label class="sr-only" for="fPractice">篩選練習</label>
          <select id="fPractice" style="max-width:220px"><option value="">全部練習</option>${window.PRACTICE_ORDER.map((id) => `<option value="${id}" ${filter.practice === id ? 'selected' : ''}>${pName(id)}</option>`).join('')}</select>
          <label class="sr-only" for="fQ">搜尋紀錄</label>
          <input type="search" id="fQ" placeholder="搜尋寫過的內容" value="${esc(filter.q)}" style="max-width:280px">
        </div>
        <div class="rec-list" id="recList"></div>
      </section>

      <section class="card-line" style="margin-top:40px">
        <h2 style="font-size:20px;font-family:var(--sans)">刪除資料</h2>
        <p class="small">刪除後無法復原，建議先匯出備份。</p>
        <div class="actions"><button class="btn btn-danger btn-sm" type="button" id="delAll">刪除全部紀錄</button><button class="btn btn-danger btn-sm" type="button" id="delAccount">刪除帳號與全部資料</button></div>
      </section>`;

    renderList();
    page.querySelectorAll('[data-track]').forEach((b) => b.addEventListener('click', async () => { await Site.setTrack(b.dataset.track); render(u); Site.toast(`已切換到${TRACKS[b.dataset.track].line}`); }));
    page.querySelector('#fPractice').addEventListener('change', (e) => { filter.practice = e.target.value; renderList(); });
    page.querySelector('#fQ').addEventListener('input', (e) => { filter.q = e.target.value; renderList(); });
    page.querySelector('#csvBtn').addEventListener('click', () => download(toCSV(records), `薩提爾筆記-${today()}.csv`, 'text/csv;charset=utf-8'));
    page.querySelector('#jsonBtn').addEventListener('click', () => download(JSON.stringify({ app: 'satir-notes', version: 1, exportedAt: new Date().toISOString(), records }, null, 2), `薩提爾筆記-${today()}.json`, 'application/json'));
    page.querySelector('#importFile').addEventListener('change', importFile);
    page.querySelector('#logoutBtn').addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST', body: {} }).catch(() => {}); location.href = '/'; });
    page.querySelector('#codeBtn').addEventListener('click', async () => {
      if (u.hasCode && !confirm('換新代碼後，舊代碼就不能再用了。確定嗎？')) return;
      try {
        const { code } = await api('/api/auth/code/new', { method: 'POST', body: {} });
        u.hasCode = true;
        page.querySelector('#codeOut').innerHTML = `<p class="code-box" style="margin-top:14px">${esc(code)}</p><p class="small">這組代碼只顯示這一次，請記下來。</p>`;
      } catch (e) { Site.toast(e.message); }
    });
    page.querySelector('#delAll').addEventListener('click', async () => {
      if (!confirm('確定要刪除全部練習紀錄嗎？這個動作無法復原。')) return;
      try { await api('/api/records', { method: 'DELETE', body: { confirm: 'DELETE_ALL' } }); records = []; render(u); Site.toast('已刪除全部紀錄'); } catch (e) { Site.toast(e.message); }
    });
    page.querySelector('#delAccount').addEventListener('click', async () => {
      if (!confirm('確定要刪除帳號與全部資料嗎？刪除後，個人代碼與 Google 綁定都會失效，無法復原。')) return;
      try { await api('/api/me', { method: 'DELETE', body: {} }); Site.store.del('satir.track'); location.href = '/'; } catch (e) { Site.toast(e.message); }
    });
  }

  function renderList() {
    const list = filtered();
    const el = document.getElementById('recList');
    if (!records.length) { el.innerHTML = '<div class="card tint" style="box-shadow:none"><p style="margin:0">還沒有紀錄。<a href="/practice/weather">從「今天的心情天氣」開始</a>，只要 1 分鐘。</p></div>'; return; }
    if (!list.length) { el.innerHTML = '<p class="muted">沒有符合條件的紀錄。</p>'; return; }
    el.innerHTML = list.map((r) => {
      const sum = Array.isArray(r.content.summary) ? r.content.summary : [];
      const t = TRACKS[r.track] || TRACKS.adult;
      return `<article class="card-line rec">
        <div class="rec-body">
          <p><strong class="hand" style="font-size:20px">${esc(pName(r.practice))}</strong>　<span class="pill" style="background:${t.soft};color:${t.text};font-size:13px">${t.line}</span></p>
          <p class="small">${Site.fmtDate(r.createdAt)}</p>
          ${sum.slice(0, 2).map(([k, v]) => `<p style="font-size:15px"><span class="small">${esc(k)}：</span>${esc(v)}</p>`).join('')}
          ${sum.length > 2 ? `<details><summary class="small" style="cursor:pointer">看完整內容</summary><pre>${sum.map(([k, v]) => `${esc(k)}：${esc(v)}`).join('\n')}</pre></details>` : ''}
        </div>
        <div class="actions"><a class="btn btn-ghost btn-sm" href="/practice/${r.practice}">再練一次</a><button class="btn btn-link btn-sm" type="button" data-del="${r.id}">刪除</button></div>
      </article>`;
    }).join('');
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('確定要刪除這筆紀錄嗎？')) return;
      try { await api('/api/records/' + b.dataset.del, { method: 'DELETE' }); records = records.filter((r) => r.id !== b.dataset.del); renderList(); Site.toast('已刪除'); }
      catch (e) { Site.toast(e.message); }
    }));
  }

  // ---------- 匯出匯入 ----------
  const today = () => new Date().toISOString().slice(0, 10);
  function download(text, name, type) {
    const blob = new Blob([type.startsWith('text/csv') ? '﻿' + text : text], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const CSV_COLS = ['id', 'practice', 'practice_name', 'track', 'created_at', 'summary', 'content_json'];
  function csvCell(v) { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
  function toCSV(list) {
    const rows = [CSV_COLS.join(',')];
    for (const r of list) {
      const sum = (r.content.summary || []).map(([k, v]) => `${k}：${v}`).join('\n');
      rows.push([r.id, r.practice, pName(r.practice), r.track, r.createdAt, sum, JSON.stringify(r.content)].map(csvCell).join(','));
    }
    return rows.join('\r\n');
  }
  function parseCSV(text) {
    const rows = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x !== ''));
  }
  function csvToRecords(text) {
    const rows = parseCSV(text.replace(/^﻿/, ''));
    const head = rows.shift() || [];
    const idx = Object.fromEntries(CSV_COLS.map((c) => [c, head.indexOf(c)]));
    if (idx.practice < 0 || idx.content_json < 0) throw new Error('CSV 欄位不對，請使用本站匯出的 CSV 檔');
    return rows.map((r) => {
      let content = null; try { content = JSON.parse(r[idx.content_json]); } catch { /* 略過 */ }
      return { id: r[idx.id], practice: r[idx.practice], track: r[idx.track], createdAt: r[idx.created_at], content };
    });
  }
  async function importFile(e) {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let list;
      if (/\.csv$/i.test(file.name) || file.type.includes('csv')) list = csvToRecords(text);
      else { const data = JSON.parse(text); list = Array.isArray(data) ? data : data.records; }
      if (!Array.isArray(list) || !list.length) throw new Error('檔案裡沒有紀錄');
      const r = await api('/api/records/import', { method: 'POST', body: { records: list } });
      Site.toast(`匯入完成：新增 ${r.added} 筆，略過重複 ${r.skipped} 筆${r.invalid ? `，格式不符 ${r.invalid} 筆` : ''}`, 4500);
      records = (await api('/api/records')).records;
      render(await Site.me());
    } catch (err) { Site.toast(err.message.includes('JSON') ? '檔案格式不正確' : err.message, 4500); }
  }

  start();
})();
