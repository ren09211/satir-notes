// 練習頁引擎：故事 → 看示範 → 換你試 → 為什麼 → 帶走一張卡
(function () {
  const { esc, TRACKS } = Site;
  const STEPS = ['故事開場', '看示範', '換你試', '為什麼要練這個', '帶走一張卡'];
  const KIND = {
    lecture: { name: '說教／建議', note: '對方感覺被評價或被指導，心門關上了一點。' },
    soothe: { name: '安撫／轉移', note: '很溫暖，但對方的感受還沒有被聽見。' },
    curious: { name: '好奇／核對', note: '對方感覺被理解，願意多說一點。' },
  };

  const id = (location.pathname.match(/\/practice\/([a-z]+)/) || [])[1] || new URLSearchParams(location.search).get('p');
  const P = window.PRACTICES[id];
  const root = document.getElementById('practice');
  if (!P) { root.innerHTML = '<div class="card"><h1>找不到這個練習</h1><p><a href="/map.html">回工具地圖</a></p></div>'; return; }
  document.title = `${P.name}｜我的薩提爾筆記`;

  let track = Site.track() || 'adult';
  let step = 0;
  let st = fresh();
  let saved = null; // { status: 'saved' | 'pending' | 'error', id }

  function fresh() {
    return { recId: crypto.randomUUID(), createdAt: new Date().toISOString(), weather: null, body: [], note: '',
      match: {}, mine: null, layer: 0, layers: {}, cong: {}, finalEdited: false, final: '', checks: {},
      round: 0, picks: {}, firstPicks: {}, myQuestion: '' };
  }
  const T = () => P.tracks[track];
  const TI = () => TRACKS[track];

  // ---------- 外框 ----------
  function render() {
    const t = TI();
    root.innerHTML = `
      <div class="practice-top">
        <div class="crumbs"><a href="/map.html">工具地圖</a><span aria-hidden="true">/</span><span>${esc(P.tool)}</span><span aria-hidden="true">/</span><strong>${esc(P.name)}</strong></div>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
          <ol class="dots" aria-label="練習進度：第 ${step + 1} 步，共 5 步">${STEPS.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'now' : ''}" title="${s}"></li>`).join('')}</ol>
          <button class="btn btn-ghost btn-sm" type="button" id="pauseBtn">暫停一下</button>
        </div>
      </div>
      <div class="track-switch" role="group" aria-label="切換路徑" style="margin-bottom:18px">
        ${Object.values(TRACKS).map((x) => `<button class="chip" type="button" data-track="${x.id}" aria-pressed="${x.id === track}">${x.line}・${x.name}</button>`).join('')}
      </div>
      <div class="practice-layout">
        <div class="practice-main"><section class="card" id="stepBox" aria-live="polite"></section></div>
        <aside class="practice-side">
          <section class="card tint" style="box-shadow:none">
            <h2 style="font-size:22px">這個練習在練什麼？</h2>
            <p style="font-size:15px">${esc(P.why.goal)}</p>
            <p class="small" style="margin:0">約 ${P.minutes} 分鐘・不打分數・可以留白</p>
          </section>
          <section class="card-line">
            <h2 style="font-size:17px;font-family:var(--sans)">延伸閱讀</h2>
            <p style="font-size:15px;margin:0"><a href="/article.html?a=${P.article}">相關文章</a><br>${esc(P.reading)}</p>
          </section>
          <section class="card-line">
            <h2 style="font-size:17px;font-family:var(--sans)">要帶工作坊或上課？</h2>
            <p style="font-size:15px;margin:0"><a href="/class.html?p=${P.id}&t=${track}">用課堂模式投影這個練習</a></p>
          </section>
        </aside>
      </div>`;
    root.querySelectorAll('[data-track]').forEach((b) => b.addEventListener('click', () => {
      track = b.dataset.track; Site.setTrack(track); render();
    }));
    root.querySelector('#pauseBtn').addEventListener('click', openPause);
    renderStep();
  }

  function nav(nextLabel = '下一步', opts = {}) {
    return `<div class="step-nav">
      ${step > 0 ? '<button class="btn btn-link" type="button" data-prev>← 上一步</button>' : '<span></span>'}
      ${nextLabel ? `<button class="btn ${TI().btn}" type="button" data-next ${opts.disabled ? 'disabled' : ''}>${nextLabel}</button>` : ''}
    </div>`;
  }
  function bindNav(box) {
    box.querySelector('[data-prev]')?.addEventListener('click', () => go(step - 1));
    box.querySelector('[data-next]')?.addEventListener('click', () => go(step + 1));
  }
  function go(n) {
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    render();
    document.getElementById('stepBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderStep() {
    const box = document.getElementById('stepBox');
    const head = `<p class="step-label">第 ${step + 1} 步・${STEPS[step]}</p>`;
    if (step === 0) box.innerHTML = head + storyHtml() + nav('看示範');
    if (step === 1) { box.innerHTML = head + demoHtml(); bindDemo(box); }
    if (step === 2) { box.innerHTML = head + '<div id="tryBox"></div>'; TRY[P.id](box.querySelector('#tryBox')); }
    if (step === 3) box.innerHTML = head + whyHtml() + nav('帶走一張卡');
    if (step === 4) { box.innerHTML = head + '<div id="cardBox"></div>'; renderCard(box.querySelector('#cardBox')); }
    if (step !== 1 && step !== 2) bindNav(box);
  }

  // ---------- 1. 故事 ----------
  function storyHtml() {
    const t = TI();
    return `<h1 style="font-size:clamp(28px,4vw,38px)">${esc(t.name)}卡住的時刻</h1>
      <div class="story">${Site.avatar(track, 72)}
        <div><p class="small" style="margin:0;color:${t.text};font-weight:500">${t.line}・${t.role}</p>
        <p class="story-text">${esc(T().story)}</p></div></div>
      <div class="comic" aria-label="三格漫畫">${T().comic.map((c) => `<div>${esc(c)}</div>`).join('')}</div>
      <p class="muted" style="margin-top:18px">如果你是${esc(t.name)}，心裡可能會有什麼感覺？先放在心上，下一步看看兩種不同的回應。</p>`;
  }

  // ---------- 2. 示範 ----------
  let demoShown = 0;
  function demoHtml() {
    const d = T().demo;
    const total = d.new.length;
    const oldTitle = P.id === 'posture' ? '四種壓力姿態' : '慣性版';
    const newTitle = P.id === 'posture' ? '一致的回應' : '薩提爾版';
    return `<h2>同一個情境，兩種回應</h2>
      <div class="demo-cols">
        <div class="demo-col"><h3><span class="pill pill-gray">${oldTitle}</span></h3>
          ${d.old.map((l) => `<div class="line old">${l.tag ? `<span class="tag">${esc(l.tag)}</span>` : ''}${esc(l.text)}</div>`).join('')}</div>
        <div class="demo-col"><h3><span class="pill pill-sky">${newTitle}</span></h3>
          ${d.new.slice(0, demoShown).map((l) => `<div class="line new"><span class="tag">${esc(l.tag)}</span>${esc(l.text)}
            ${l.note ? `<details><summary>為什麼這樣說？</summary>${esc(l.note)}</details>` : ''}</div>`).join('')}
          ${demoShown < total ? `<div class="actions" style="margin-top:6px"><button class="btn btn-ghost btn-sm" type="button" data-more>下一句（${demoShown}/${total}）</button><button class="btn btn-link btn-sm" type="button" data-all>全部顯示</button></div>` : ''}
        </div>
      </div>
      ${nav('換你試試', { disabled: demoShown < total })}
      ${demoShown < total ? '<p class="small" style="text-align:right;margin:6px 0 0">看完右邊每一句，就可以進到下一步。</p>' : ''}`;
  }
  function bindDemo(box) {
    box.querySelector('[data-more]')?.addEventListener('click', () => { demoShown++; renderStep(); });
    box.querySelector('[data-all]')?.addEventListener('click', () => { demoShown = T().demo.new.length; renderStep(); });
    bindNav(box);
  }

  // ---------- 4. 為什麼 ----------
  function whyHtml() {
    return `<h2>為什麼要練這個？</h2><ul class="why-list">
      <li><b>練習目的</b>${esc(P.why.goal)}</li>
      <li><b>背後的薩提爾信念</b>${esc(P.why.belief)}</li>
      <li><b>生活裡可以這樣用</b>${esc(P.why.daily)}</li></ul>`;
  }

  // ---------- 3. 換你試 ----------
  const chipsHtml = (list, selected, attr) => `<div class="chips">${list.map((c) => `<button class="chip" type="button" ${attr}="${esc(c)}" aria-pressed="${selected.includes(c)}">${esc(c)}</button>`).join('')}</div>`;

  const TRY = {
    weather(el) {
      el.innerHTML = `<h2>你現在是什麼天氣？</h2>
        <p class="muted">選一張最像現在心情的天氣卡。</p>
        <div class="weather-grid" role="group" aria-label="心情天氣">${P.weathers.map(([w, d]) => `<button class="weather-card" type="button" data-w="${w}" aria-pressed="${st.weather === w}"><strong class="hand" style="font-size:20px">${w}</strong><small>${d}</small></button>`).join('')}</div>
        <h3 style="margin-top:24px">身體哪裡最有感覺？</h3>
        ${chipsHtml(P.bodyParts, st.body, 'data-b')}
        <div class="field" style="margin-top:20px"><label for="wNote">想對現在的自己說一句話嗎？（可留白）</label>
        <textarea id="wNote" rows="2" placeholder="例如：我有點累，但我還撐得住。">${esc(st.note)}</textarea></div>
        ${nav('看看為什麼', { disabled: !st.weather })}`;
      el.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => { st.weather = b.dataset.w; TRY.weather(el); }));
      el.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { toggle(st.body, b.dataset.b); TRY.weather(el); }));
      el.querySelector('#wNote').addEventListener('input', (e) => { st.note = e.target.value; });
      bindNav(el.closest('#stepBox'));
    },

    posture(el) {
      const keys = ['placate', 'blame', 'reason', 'distract'];
      const order = [2, 0, 3, 1];
      const old = T().demo.old;
      const nameToKey = Object.fromEntries(keys.map((k) => [P.postures[k].name, k]));
      const done = order.every((i) => st.match[i]);
      el.innerHTML = `<h2>先認認看：這是哪一種姿態？</h2>
        <p class="muted">${esc(TI().name)}可能說出的四句話，各是哪一種壓力姿態？</p>
        ${order.map((i) => {
          const ans = nameToKey[old[i].tag];
          const pick = st.match[i];
          return `<div class="match-item"><p class="hand" style="font-size:18px;margin:0 0 8px">${esc(old[i].text)}</p>
            <div class="chips">${keys.map((k) => `<button class="chip" type="button" data-m="${i}" data-k="${k}" aria-pressed="${pick === k}">${P.postures[k].name}</button>`).join('')}</div>
            ${pick ? `<div class="feedback ${pick === ans ? 'ok' : 'try'}">${pick === ans ? `對，這是「${P.postures[ans].name}」：${P.postures[ans].ignores}。` : `再想想：這句話忽略了誰？（提示：${P.postures[ans].ignores}）`}</div>` : ''}
          </div>`;
        }).join('')}
        <h2 style="margin-top:28px">壓力來的時候，你最常像哪一張？</h2>
        <p class="muted">沒有好壞，選最像你「外在表現」的那張就好。</p>
        <div class="posture-grid" role="group" aria-label="五種姿態">${[...keys, 'congruent'].map((k) => `<button class="posture-card" type="button" data-p="${k}" aria-pressed="${st.mine === k}"><strong class="hand" style="font-size:20px">${P.postures[k].name}</strong><span class="figure">${P.postures[k].figure}</span><span style="font-size:14px">${P.postures[k].ignores}</span></button>`).join('')}</div>
        ${st.mine ? (() => { const p = P.postures[st.mine]; return `<div class="card-line" style="margin-top:16px">
          <h3>${p.name}${st.mine === 'congruent' ? '' : '，正在保護你'}</h3>
          ${st.mine === 'congruent' ? `<p>很好！一致是可以一直練習的方向。試著回想：有沒有哪些情境，比較容易跑出其他姿態？</p>` : `
          <p><b>心裡常有的感受：</b>${p.inner}</p><p><b>它在保護：</b>${p.protects}</p>
          <p><b>藏在裡面的資源：</b>${p.resource}</p><p style="margin:0"><b>下次可以試試：</b>${p.try}</p>`}</div>`; })() : ''}
        <div class="field" style="margin-top:20px"><label for="pNote">最近有沒有一件小事，讓你用了這個姿態？（可留白）</label>
        <textarea id="pNote" rows="2">${esc(st.note)}</textarea></div>
        ${nav('看看為什麼', { disabled: !(done && st.mine) })}
        ${!(done && st.mine) ? '<p class="small" style="text-align:right;margin:6px 0 0">四句都選過、再選一張你的姿態，就能繼續。</p>' : ''}`;
      el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { st.match[b.dataset.m] = b.dataset.k; TRY.posture(el); }));
      el.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { st.mine = b.dataset.p; TRY.posture(el); }));
      el.querySelector('#pNote').addEventListener('input', (e) => { st.note = e.target.value; });
      bindNav(el.closest('#stepBox'));
    },

    iceberg(el) {
      const L = P.layers;
      const i = st.layer;
      const layer = L[i];
      const cur = st.layers[layer.key] || (st.layers[layer.key] = { chips: [], text: '' });
      const filled = (k) => { const v = st.layers[k]; return v && (v.chips.length || v.text.trim()); };
      el.innerHTML = `<h2>想一件你自己的小事，一層一層往下潛</h2>
        <p class="muted">請選一件讓你心情 3 分以下的小事（滿分 10 分），不必是大事。</p>
        <div class="iceberg-wrap">
          <ol class="layers" aria-label="冰山八層">${L.map((l, j) => `<li><button type="button" data-l="${j}" class="${j === i ? 'now' : ''}" style="background:${l.bg};${j === 0 ? 'border:1.5px solid #D6E4F0' : ''}" ${j === i ? 'aria-current="step"' : ''}><span>${l.name}</span><span style="font-size:13px">${j === i ? '現在' : filled(l.key) ? '已寫' : ''}</span></button></li>`).join('')}</ol>
          <div>
            <div class="prompt"><p class="q">${esc(layer.q)}</p><p class="small" style="color:#557394">${esc(layer.hint)}</p></div>
            ${layer.chips.length ? chipsHtml(layer.chips, cur.chips, 'data-c') : ''}
            <div class="field" style="margin:0"><label for="lText">${layer.chips.length ? '想多寫一點嗎？（可留白）' : '寫下來（可留白）'}</label>
            <textarea id="lText" rows="3">${esc(cur.text)}</textarea></div>
            <div id="exBox"></div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center">
              <button class="btn btn-link" type="button" data-skip>${i < L.length - 1 ? '先跳過這層' : ''}</button>
              <div class="actions">
                <button class="btn btn-ghost btn-sm" type="button" data-ex>看${esc(TI().name)}的例子</button>
                ${i < L.length - 1 ? `<button class="btn btn-sky" type="button" data-down>往下潛一層 ↓</button>` : `<button class="btn btn-sky" type="button" data-next>完成潛水</button>`}
              </div>
            </div>
          </div>
        </div>
        <div class="step-nav"><button class="btn btn-link" type="button" data-prev>← 上一步</button><span></span></div>`;
      el.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { st.layer = +b.dataset.l; TRY.iceberg(el); }));
      el.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { toggle(cur.chips, b.dataset.c); b.setAttribute('aria-pressed', cur.chips.includes(b.dataset.c)); }));
      el.querySelector('#lText').addEventListener('input', (e) => { cur.text = e.target.value; });
      el.querySelector('[data-ex]').addEventListener('click', () => {
        el.querySelector('#exBox').innerHTML = `<div class="feedback try" style="margin:0">${esc(TI().name)}的答案：${esc(T().examples[i])}</div>`;
      });
      el.querySelector('[data-skip]').addEventListener('click', () => { if (i < L.length - 1) { st.layer++; TRY.iceberg(el); } });
      el.querySelector('[data-down]')?.addEventListener('click', () => { st.layer++; TRY.iceberg(el); });
      bindNav(el.closest('#stepBox'));
    },

    congruence(el) {
      const c = st.cong;
      const compose = () => {
        const parts = [];
        if (c.fact) parts.push(`${c.fact}，`);
        if (c.feeling) parts.push(`我覺得${c.feeling}，`);
        if (c.care) parts.push(`因為我很在意${c.care}。`);
        if (c.other) parts.push(`我知道${c.other}。`);
        if (c.ask) parts.push(c.ask);
        return parts.join('').replace(/，$/, '。');
      };
      if (!st.finalEdited) st.final = compose();
      el.innerHTML = `<h2>把你想說的話，改成一致的版本</h2>
        <div class="field"><label for="cOrig">原本想說出口的那一句</label><input type="text" id="cOrig" value="${esc(c.original || '')}" placeholder="例如：${esc(T().example.original)}"></div>
        <div class="grid" style="gap:16px">
          <div class="card-line"><p class="pill pill-clay">我</p>
            <div class="field"><label for="cFeel">我的感受</label>${chipsHtml(P.feelings, c.feeling ? [c.feeling] : [], 'data-f')}<input type="text" id="cFeel" value="${esc(c.feeling || '')}" style="margin-top:8px"></div>
            <div class="field" style="margin:0"><label for="cCare">我在意的是</label><input type="text" id="cCare" value="${esc(c.care || '')}" placeholder="例如：${esc(T().example.care)}"></div></div>
          <div class="card-line"><p class="pill pill-sage">你</p>
            <div class="field" style="margin:0"><label for="cOther">我看見對方的狀況</label><input type="text" id="cOther" value="${esc(c.other || '')}" placeholder="例如：${esc(T().example.other)}"></div></div>
          <div class="card-line"><p class="pill pill-sky">情境</p>
            <div class="field"><label for="cFact">發生的事實（不用「總是」「永遠」）</label><input type="text" id="cFact" value="${esc(c.fact || '')}" placeholder="例如：${esc(T().example.fact)}"></div>
            <div class="field" style="margin:0"><label for="cAsk">具體、可做的請求</label><input type="text" id="cAsk" value="${esc(c.ask || '')}" placeholder="例如：${esc(T().example.ask)}"></div></div>
        </div>
        <div class="field" style="margin-top:18px"><label for="cFinal">一致性版本（可以自己再修）</label><textarea id="cFinal" class="compose" rows="4">${esc(st.final)}</textarea></div>
        <div class="checklist" role="group" aria-label="自我檢查">
          <label><input type="checkbox" data-ck="self" ${st.checks.self ? 'checked' : ''}>有說出我自己的感受與在意</label>
          <label><input type="checkbox" data-ck="other" ${st.checks.other ? 'checked' : ''}>有照顧到對方，沒有貼標籤</label>
          <label><input type="checkbox" data-ck="ask" ${st.checks.ask ? 'checked' : ''}>請求具體、對方做得到</label>
        </div>
        <p><button class="btn btn-ghost btn-sm" type="button" data-example>填入${esc(TI().name)}的例子</button></p>
        <div class="feedback try" style="margin-bottom:0">一致不是把心裡話全說出來：時機不對時，選擇先不說，也是照顧情境的一種一致。</div>
        ${nav('看看為什麼', { disabled: !st.final.trim() })}`;
      const bind = (sel, key) => el.querySelector(sel).addEventListener('input', (e) => {
        c[key] = e.target.value.trim(); if (!st.finalEdited) { st.final = compose(); el.querySelector('#cFinal').value = st.final; }
        el.querySelector('[data-next]').disabled = !st.final.trim();
      });
      bind('#cOrig', 'original'); bind('#cFeel', 'feeling'); bind('#cCare', 'care'); bind('#cOther', 'other'); bind('#cFact', 'fact'); bind('#cAsk', 'ask');
      el.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { c.feeling = b.dataset.f; TRY.congruence(el); }));
      el.querySelector('#cFinal').addEventListener('input', (e) => { st.final = e.target.value; st.finalEdited = true; el.querySelector('[data-next]').disabled = !st.final.trim(); });
      el.querySelectorAll('[data-ck]').forEach((b) => b.addEventListener('change', () => { st.checks[b.dataset.ck] = b.checked; }));
      el.querySelector('[data-example]').addEventListener('click', () => { Object.assign(c, T().example); st.finalEdited = false; TRY.congruence(el); });
      bindNav(el.closest('#stepBox'));
    },

    curious(el) {
      const rounds = T().rounds;
      const r = st.round;
      if (r >= rounds.length) return curiousWrite(el);
      const R = rounds[r];
      const pick = st.picks[r];
      const opened = Object.entries(st.firstPicks).reduce((s, [k, kind]) => s + (kind === 'curious' ? 2 : 0), 0);
      const doorPct = Math.min(100, 15 + (opened / (rounds.length * 2)) * 85);
      el.innerHTML = `<h2>對話小遊戲：哪一句能讓心門打開？</h2>
        <div class="door" aria-label="心門打開的程度"><span>心門</span><div class="door-bar"><span style="width:${doorPct}%"></span></div><span>第 ${r + 1}／${rounds.length} 句</span></div>
        <div style="margin-top:18px" class="dialog-bubble"><div class="bubble">${esc(R.say)}</div></div>
        <p class="label">你會怎麼回？</p>
        <div class="options">${R.options.map((o, j) => `<button class="option" type="button" data-o="${j}" aria-pressed="${pick === j}">${esc(o.text)}</button>`).join('')}</div>
        ${pick !== undefined ? (() => { const o = R.options[pick]; const k = KIND[o.kind]; return `
          <div class="dialog-bubble" style="margin-top:16px"><div class="bubble">${esc(o.reply)}</div></div>
          <div class="feedback ${o.kind === 'curious' ? 'ok' : 'try'}"><b>${k.name}</b>：${k.note}${o.kind !== 'curious' ? ' 換一句試試看？' : ''}</div>`; })() : ''}
        <div class="step-nav"><button class="btn btn-link" type="button" data-back>← ${r === 0 ? '上一步' : '上一句'}</button>
        <button class="btn btn-primary" type="button" data-go ${pick !== undefined && R.options[pick].kind === 'curious' ? '' : 'disabled'}>${r < rounds.length - 1 ? '繼續對話' : '換你寫一句'}</button></div>
        ${pick === undefined || R.options[pick].kind !== 'curious' ? '<p class="small" style="text-align:right;margin:6px 0 0">找到讓對方願意多說的那一句，就能繼續。</p>' : ''}`;
      el.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
        const j = +b.dataset.o; st.picks[r] = j;
        if (!(r in st.firstPicks)) st.firstPicks[r] = R.options[j].kind;
        TRY.curious(el);
      }));
      el.querySelector('[data-back]').addEventListener('click', () => { if (r === 0) go(step - 1); else { st.round--; TRY.curious(el); } });
      el.querySelector('[data-go]').addEventListener('click', () => { st.round++; TRY.curious(el); });
    },
  };

  function curiousWrite(el) {
    el.innerHTML = `<h2>換你寫一句好奇的問句</h2>
      <p class="muted">想一個你身邊的人最近說過、讓你很想給建議的一句話。試著不說教，寫一句好奇的問句。</p>
      <div class="field"><label for="qSit">對方說了什麼？（可留白）</label><input type="text" id="qSit" value="${esc(st.note)}" placeholder="例如：${esc(T().rounds[0].say)}"></div>
      <p class="label">可以從這些開頭試試：</p>
      <div class="chips">${P.starters.map((s) => `<button class="chip" type="button" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="field" style="margin-top:14px"><label for="qMine">我的好奇問句</label><textarea id="qMine" rows="3">${esc(st.myQuestion)}</textarea></div>
      <div class="step-nav"><button class="btn btn-link" type="button" data-back>← 回對話遊戲</button><button class="btn btn-primary" type="button" data-next ${st.myQuestion.trim() ? '' : 'disabled'}>看看為什麼</button></div>`;
    el.querySelector('#qSit').addEventListener('input', (e) => { st.note = e.target.value; });
    const ta = el.querySelector('#qMine');
    ta.addEventListener('input', () => { st.myQuestion = ta.value; el.querySelector('[data-next]').disabled = !ta.value.trim(); });
    el.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => {
      ta.value = (ta.value ? ta.value + ' ' : '') + b.dataset.s; st.myQuestion = ta.value; ta.focus();
      el.querySelector('[data-next]').disabled = false;
    }));
    el.querySelector('[data-back]').addEventListener('click', () => { st.round = T().rounds.length - 1; TRY.curious(el); });
    el.querySelector('[data-next]').addEventListener('click', () => go(step + 1));
  }

  function toggle(arr, v) { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }

  // ---------- 5. 摘要卡 ----------
  function summary() {
    const rows = [];
    const add = (k, v) => { if (v && String(v).trim()) rows.push([k, String(v).trim()]); };
    if (P.id === 'weather') { add('心情天氣', st.weather); add('身體感覺', st.body.join('、')); add('想對自己說', st.note); }
    if (P.id === 'posture') {
      const keys = { 討好: 'placate', 指責: 'blame', 超理智: 'reason', 打岔: 'distract' };
      const old = T().demo.old;
      const right = Object.entries(st.match).filter(([i, k]) => keys[old[i].tag] === k).length;
      add('認出的姿態', `${right}／4 句`);
      if (st.mine) { const p = P.postures[st.mine]; add('我壓力下常用', p.name); if (st.mine !== 'congruent') { add('它在保護', p.protects); add('藏著的資源', p.resource); add('下次試試', p.try); } }
      add('最近一件小事', st.note);
    }
    if (P.id === 'iceberg') P.layers.forEach((l) => { const v = st.layers[l.key]; if (v) add(l.name, [v.chips.join('、'), v.text].filter((x) => x && x.trim()).join('；')); });
    if (P.id === 'congruence') { add('原本想說', st.cong.original); add('一致性版本', st.final); }
    if (P.id === 'curious') {
      const n = Object.values(st.firstPicks).filter((k) => k === 'curious').length;
      add('第一次就選了好奇', `${n}／${T().rounds.length} 句`); add('對方說', st.note); add('我的好奇問句', st.myQuestion);
    }
    return rows;
  }

  function record() {
    return { id: st.recId, practice: P.id, track, createdAt: st.createdAt,
      content: { title: P.name, summary: summary(), state: JSON.parse(JSON.stringify(st)) } };
  }

  async function renderCard(el) {
    const rows = summary();
    const t = TI();
    el.innerHTML = `<h2>你的練習摘要卡</h2>
      <div class="summary-card" id="sumCard">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">${Site.avatar(track, 52)}<div><h3 style="margin:0">${esc(P.name)}</h3><p class="small" style="margin:0">${t.line}・${Site.fmtDate(st.createdAt)}</p></div></div>
        ${rows.length ? `<dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '<p class="muted">這次你都留白了，也沒關係。願意停下來，就是覺察的開始。</p>'}
      </div>
      <div class="save-status" id="saveStatus" style="margin-top:14px">儲存中……</div>
      <div class="actions" style="margin-top:18px">
        <button class="btn btn-ghost" type="button" id="dlBtn">下載成圖片</button>
        <button class="btn btn-ghost" type="button" id="againBtn">再做一次</button>
        ${nextPractice() ? `<a class="btn ${t.btn}" href="/practice/${nextPractice()}">下一個練習</a>` : `<a class="btn ${t.btn}" href="/records.html">看我的紀錄</a>`}
      </div>
      <div class="step-nav"><button class="btn btn-link" type="button" data-prev>← 上一步</button><a href="/article.html?a=${P.article}">延伸閱讀：相關文章 →</a></div>`;
    bindNav(el.closest('#stepBox'));
    el.querySelector('#dlBtn').addEventListener('click', () => downloadCard(rows));
    el.querySelector('#againBtn').addEventListener('click', () => { st = fresh(); saved = null; demoShown = 0; go(2); });
    await save(el.querySelector('#saveStatus'));
  }

  async function save(statusEl) {
    const u = await Site.me();
    if (!u) {
      statusEl.innerHTML = `<span>還沒登入，這次的練習還沒保存。</span><button class="btn btn-sm ${TI().btn}" type="button" id="loginSave">登入並保存</button>`;
      statusEl.querySelector('#loginSave').addEventListener('click', () => {
        Site.addPending(record());
        location.href = '/login.html?return=' + encodeURIComponent('/records.html');
      });
      return;
    }
    try {
      await Site.api('/api/records', { method: 'POST', body: record() });
      saved = { status: 'saved', id: st.recId };
      statusEl.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6F8F6B" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>
        <span>已存入我的紀錄（只有你看得到）</span><a href="/records.html">查看</a><button class="btn btn-link btn-sm" type="button" id="delRec">刪除這筆</button>`;
      statusEl.querySelector('#delRec').addEventListener('click', async () => {
        if (!confirm('確定要刪除這筆練習紀錄嗎？')) return;
        try { await Site.api('/api/records/' + st.recId, { method: 'DELETE' }); statusEl.textContent = '這筆紀錄已刪除。'; saved = null; }
        catch (e) { Site.toast(e.message); }
      });
    } catch (e) {
      statusEl.innerHTML = `<span>儲存失敗：${esc(e.message)}</span><button class="btn btn-ghost btn-sm" type="button" id="retry">再試一次</button>`;
      statusEl.querySelector('#retry').addEventListener('click', () => save(statusEl));
    }
  }

  function nextPractice() { const o = window.PRACTICE_ORDER; return o[o.indexOf(P.id) + 1]; }

  function downloadCard(rows) {
    const W = 1080, pad = 80;
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    const hand = '"LXGW WenKai TC", "Noto Sans TC", serif';
    const wrap = (text, font, maxW) => {
      ctx.font = font; const lines = []; let line = '';
      for (const ch of String(text)) {
        if (ch === '\n') { lines.push(line); line = ''; continue; }
        if (ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ch; } else line += ch;
      }
      if (line) lines.push(line); return lines;
    };
    const blocks = rows.map(([k, v]) => ({ k, lines: wrap(v, `40px ${hand}`, W - pad * 2) }));
    const H = Math.max(1080, 300 + blocks.reduce((s, b) => s + 50 + b.lines.length * 58 + 26, 0) + 120);
    cv.width = W; cv.height = H;
    ctx.fillStyle = '#FBF5EC'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(217,130,91,.18)'; ctx.beginPath(); ctx.arc(W - 120, 140, 110, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(93,135,174,.14)'; ctx.beginPath(); ctx.arc(110, H - 120, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4A3B32'; ctx.font = `bold 64px ${hand}`; ctx.fillText(P.name, pad, 160);
    ctx.fillStyle = '#8A7A6C'; ctx.font = '30px "Noto Sans TC", sans-serif';
    ctx.fillText(`${TI().line}・${Site.fmtDate(st.createdAt)}`, pad, 215);
    let y = 300;
    for (const b of blocks) {
      ctx.fillStyle = '#A4532F'; ctx.font = '30px "Noto Sans TC", sans-serif'; ctx.fillText(b.k, pad, y); y += 50;
      ctx.fillStyle = '#4A3B32'; ctx.font = `40px ${hand}`;
      for (const l of b.lines) { ctx.fillText(l, pad, y); y += 58; }
      y += 26;
    }
    ctx.fillStyle = '#8A7A6C'; ctx.font = '26px "Noto Sans TC", sans-serif'; ctx.fillText('我的薩提爾筆記', pad, H - 60);
    const a = document.createElement('a');
    a.download = `${P.name}-${st.createdAt.slice(0, 10)}.png`;
    a.href = cv.toDataURL('image/png'); a.click();
  }

  // ---------- 暫停 ----------
  function openPause() {
    let layer = document.getElementById('pauseLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'pauseLayer'; layer.className = 'pause-layer'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', '暫停一下');
      layer.innerHTML = `<div class="pause-box"><h2>先停一下，照顧自己</h2>
        <div class="breath" aria-hidden="true"></div><p class="hand breath-text" style="font-size:24px"></p>
        <p class="muted">跟著圓圈，慢慢吸氣、吐氣。不想繼續也完全沒關係。</p>
        <p class="small">如果心裡很難受，可以打安心專線 1925（24 小時）。</p>
        <div class="actions" style="justify-content:center;margin-top:18px"><button class="btn btn-primary" type="button" data-resume>我好一點了，繼續</button><a class="btn btn-ghost" href="/">回首頁</a></div></div>`;
      document.body.append(layer);
      layer.querySelector('[data-resume]').addEventListener('click', () => layer.classList.remove('open'));
      layer.addEventListener('keydown', (e) => { if (e.key === 'Escape') layer.classList.remove('open'); });
    }
    layer.classList.add('open');
    layer.querySelector('[data-resume]').focus();
  }

  render();
})();
