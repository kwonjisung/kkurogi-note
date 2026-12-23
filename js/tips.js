/* 조립 Tip 게시판 (제품 탭 → 🔧 조립 Tip) — 사진과 글을 올려 모임원 모두가 함께 보는 공용 게시판.
   위키처럼 누구나 고칠 수 있고(✏️ 고치기), 고치기 전 내용은 '고친 기록'에 남아 되돌릴 수 있음. 글 삭제는 처음 쓴 기기만.
   서버: /api/tips (netlify/functions/tips.mjs). 글쓴이 확인은 기기 번호(kk_vid)로, 같은 기기에서만 삭제 가능.
   window.Tips = { load(), count(pno) → 그 제품번호의 팁 수, open(q) → 조립 Tip 화면으로 가서 검색, write(제품 목록) → 글쓰기 }
   한 팁에 여러 제품을 걸 수 있음(prods) — PAT 조회에서 '☑ 여러 제품 골라 Tip 쓰기'로 골라 오거나 글쓰기 창에서 ＋ 추가 */
(() => {
  const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VID = (() => { try { let v = localStorage.getItem('kk_vid'); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem('kk_vid', v); } return v; } catch (e) { return 'anon' + Date.now(); } })();
  const digits = v => String(v || '').replace(/\D/g, ''), fmtNo = d => d.length === 8 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}` : d;
  let items = [], loaded = false, busy = false, open1 = null, editId = null, histOpen = null;
  const MAXP = 5;
  const ago = t => { const m = (Date.now() - new Date(t)) / 6e4; return m < 1 ? '방금' : m < 60 ? `${Math.round(m)}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${new Date(t).getMonth() + 1}/${new Date(t).getDate()}`; };
  const img = k => `/api/tips?img=${encodeURIComponent(k)}`;

  // 적용 제품: 새 글은 prods(여러 개), 옛 글은 pno·pname 하나
  const prodsOf = t => t.prods && t.prods.length ? t.prods : (t.pno || t.pname ? [{ no: t.pno || '', name: t.pname || '' }] : []);
  const pLabel = p => [p.name, p.no && fmtNo(p.no)].filter(Boolean).join(' · ');
  async function load() {
    try { const r = await fetch('/api/tips?me=' + encodeURIComponent(VID), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); items = (await r.json()).items || []; loaded = true; }
    catch (e) { if (!loaded) $('#tipList').innerHTML = `<div class="empty">조립 Tip을 불러오지 못했어요. 배포된 사이트에서 다시 열어 주세요.</div>`; return; }
    render(); window.renderPat && renderPat();
  }
  function render() {
    const q = $('#tq').value.trim().toLowerCase(), qd = digits(q);
    const list = items.filter(t => { const ps = prodsOf(t); return !q || [t.title, t.body, t.author, ...ps.map(p => p.name)].join(' ').toLowerCase().includes(q) || (qd.length >= 3 && ps.some(p => (p.no || '').includes(qd))); });
    $('#tCount').textContent = loaded ? `${list.length}개` : '';
    $('#tipList').innerHTML = !loaded ? '<div class="empty">불러오는 중…</div>' : !list.length ? `<div class="empty">${q ? `'${esc(q)}'에 맞는 팁이 없어요.` : '아직 올라온 팁이 없어요. 첫 팁을 올려 보세요!'}</div>` :
      list.map(t => { const on = open1 === t.id; return `<article class="tip${on ? ' on' : ''}" data-id="${esc(t.id)}">
        <div class="tipH" data-act="toggle">${t.photos[0] ? `<img src="${img(t.photos[0])}" alt="" loading="lazy">` : '<span class="noimg">🔧</span>'}
          <div class="tipT"><b>${esc(t.title)}</b>${(ps => ps.length ? `<small class="tp">📦 ${esc(pLabel(ps[0]))}${ps.length > 1 ? ` <em>외 ${ps.length - 1}개</em>` : ''}</small>` : '')(prodsOf(t))}
          <small class="tm">${esc(t.author)} · ${ago(t.ts)} · 👍 ${t.likes}${t.photos.length > 1 ? ` · 📷 ${t.photos.length}` : ''}</small></div></div>
        ${on ? `<div class="tipB">${(ps => ps.length > 1 ? `<div class="tProdsV"><small>📦 적용 제품 ${ps.length}개</small>${ps.map(p => `<span>${esc(pLabel(p))}</span>`).join('')}</div>` : '')(prodsOf(t))}<p>${esc(t.body).replace(/\n/g, '<br>')}</p>${t.photos.length ? `<div class="tipImgs">${t.photos.map(k => `<a href="${img(k)}" target="_blank" rel="noopener"><img src="${img(k)}" alt="팁 사진" loading="lazy"></a>`).join('')}</div>` : ''}
          ${t.edits ? `<p class="tEd">✏️ ${t.edits}번 고침 · 마지막 ${esc(t.lastBy || '')} ${ago(t.editedAt)} · 처음 ${esc(t.author)}</p>` : ''}
          <div class="tipA"><button type="button" class="btn${t.liked ? ' pri' : ''}" data-act="like">👍 도움돼요 ${t.likes}</button><button type="button" class="btn" data-act="edit">✏️ 고치기</button>${t.mine ? '<button type="button" class="x" data-act="del">삭제</button>' : ''}</div>
          ${t.edits ? `<details class="tHist"${histOpen === t.id ? ' open' : ''}><summary data-act="hist">고친 기록 ${t.edits}개</summary>${t.history.slice().reverse().map((h, i) => `<div class="tH"><div><b>${esc(h.title)}</b><small>${esc(h.by || '')} · ${ago(h.ts)}${i === 0 ? ' (바로 전)' : ''}</small><p>${esc(h.body).replace(/\n/g, '<br>')}</p></div><button type="button" class="btn ghost" data-act="revert" data-h="${t.history.length - 1 - i}">이 내용으로 되돌리기</button></div>`).join('')}</details>` : ''}</div>` : ''}</article>`; }).join('');
  }
  // 사진 줄이기: 긴 변 1280px, JPEG 0.8 (보통 150~300KB)
  const shrink = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .8)); };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('사진을 열 수 없어요')); }; im.src = u; });
  let shots = [], prods = [];
  // 적용 제품 칩: ✕로 빼고, 아래 제품번호·이름 칸에 적고 '＋ 추가'로 더함
  const drawProds = () => { $('#tProds').innerHTML = prods.length ? prods.map((p, i) => `<span>${esc(pLabel(p))}<button type="button" data-prm="${i}" aria-label="${esc(p.name || p.no)} 빼기">✕</button></span>`).join('') : '<small>아직 없어요 — 아래에 적고 ＋ 추가 (없어도 돼요)</small>';
    $('#tProdLbl').textContent = `적용 제품 ${prods.length ? prods.length + '개' : ''}`; };
  const addTyped = () => { const f = $('#tipForm'), no = digits(f.pno.value), name = f.pname.value.trim(); if (!no && !name) return false;
    if (!prods.some(p => (no && p.no === no) || (!no && p.name === name))) prods.push({ no, name }); f.pno.value = f.pname.value = ''; drawProds(); return true; };
  // shots: 새 사진은 dataURL 문자열, 이미 올라간 사진은 {k:key}
  const lim = () => MAXP;   // 새 글·고치기 모두 최대 5장
  const drawShots = () => { $('#tShots').innerHTML = shots.map((s, i) => `<span><img src="${typeof s === 'string' ? s : img(s.k)}" alt=""><button type="button" data-rm="${i}" aria-label="사진 빼기">✕</button></span>`).join('') + (shots.length < lim() ? '<label class="tAdd">＋ 사진<input type="file" id="tFile" accept="image/*" multiple hidden></label>' : ''); };
  // src: 고칠 글(또는 되돌릴 예전 내용). 없으면 새 글
  // pre: 미리 넣을 제품 목록 [{no,name}] (PAT 조회에서 골라 온 것), src: 고칠 글(또는 되돌릴 예전 내용)
  function openForm(pre, src, id) {
    const m = $('#tipModal'), f = $('#tipForm'); f.reset(); editId = id || null; $('#tMsg').textContent = '';
    $('#tipTitle').textContent = editId ? '✏️ 조립 Tip 고치기' : '✏️ 조립 Tip 올리기'; f.querySelector('[type=submit]').textContent = editId ? '고친 내용 저장' : '올리기';
    $('#tPhotoLbl').textContent = `사진 (최대 ${lim()}장)`;
    try { f.author.value = localStorage.getItem('kk_tipname') || ''; } catch (e) {}
    shots = src ? (src.photos || []).map(k => ({ k })) : [];
    if (src) { f.title.value = src.title; f.body.value = src.body; }
    prods = (src ? prodsOf(src) : (pre || [])).map(p => ({ no: digits(p.no || ''), name: p.name || '' }));
    drawProds(); drawShots(); m.hidden = false; setTimeout(() => f.title.focus(), 50);
  }
  async function submit(e) {
    e.preventDefault(); if (busy) return; const f = $('#tipForm'), msg = $('#tMsg');
    if (!f.title.value.trim() || !f.body.value.trim()) { msg.textContent = '제목과 내용을 적어 주세요'; return; }
    addTyped();   // 칸에 적어 두고 '＋ 추가'를 안 눌렀어도 넣음
    busy = true; f.querySelector('[type=submit]').disabled = true; msg.textContent = '올리는 중…';
    try { localStorage.setItem('kk_tipname', f.author.value.trim()); } catch (e) {}
    try { const base = { vid: VID, title: f.title.value, body: f.body.value, prods, author: f.author.value };
      const payload = editId ? { ...base, op: 'edit', id: editId, keep: shots.filter(s => typeof s !== 'string').map(s => s.k), photos: shots.filter(s => typeof s === 'string') } : { ...base, op: 'add', photos: shots };
      const r = await fetch('/api/tips', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `서버 오류 (${r.status})`);
      if (editId) { const i = items.findIndex(x => x.id === editId); if (i >= 0) items[i] = j.item; } else items.unshift(j.item); open1 = j.item.id; $('#tipModal').hidden = true; $('#tq').value = ''; render(); window.renderPat && renderPat(); toast(editId ? '고친 내용을 저장했어요' : '조립 Tip을 올렸어요'); window.KLOG && KLOG.add('info', editId ? '조립 Tip 고침' : '조립 Tip 올림'); editId = null;
    } catch (err) { msg.textContent = err.message; }
    busy = false; f.querySelector('[type=submit]').disabled = false;
  }
  async function act(id, op) {
    const r = await fetch('/api/tips', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, id, vid: VID }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `서버 오류 (${r.status})`); return j;
  }
  function init() {
    $('#tq').addEventListener('input', render);
    $('#tWrite').addEventListener('click', () => openForm());
    $('#tipForm').addEventListener('submit', submit);
    $('#tipForm').pno.addEventListener('change', e => { const f = $('#tipForm'), d = digits(e.target.value); if (d && !f.pname.value && window.pats) { const p = window.pats().find(x => digits(x.no) === d); if (p) f.pname.value = p.name; } });
    $('#tPAdd').addEventListener('click', () => { if (!addTyped()) $('#tMsg').textContent = '제품번호나 제품명을 적고 눌러 주세요'; else $('#tMsg').textContent = ''; });
    $('#tProds').addEventListener('click', e => { const b = e.target.closest('[data-prm]'); if (b) { prods.splice(+b.dataset.prm, 1); drawProds(); } });
    $('#tShots').addEventListener('change', async e => { if (e.target.id !== 'tFile') return; const fs = [...e.target.files].slice(0, lim() - shots.length);
      for (const f of fs) { try { shots.push(await shrink(f)); } catch (err) { $('#tMsg').textContent = err.message; } } drawShots(); });
    $('#tShots').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { shots.splice(+b.dataset.rm, 1); drawShots(); } });
    $('#tipList').addEventListener('click', async e => { const el = e.target.closest('[data-act]'), card = e.target.closest('.tip'); if (!el || !card) return; const id = card.dataset.id, t = items.find(x => x.id === id);
      if (el.dataset.act === 'toggle') { open1 = open1 === id ? null : id; histOpen = null; render(); return; }
      if (el.dataset.act === 'hist') { setTimeout(() => { histOpen = card.querySelector('.tHist').open ? id : null; }, 0); return; }
      if (el.dataset.act === 'edit') { openForm(null, t, id); return; }
      if (el.dataset.act === 'revert') { const h = t.history[+el.dataset.h]; openForm(null, h, id); $('#tMsg').textContent = '예전 내용을 불러왔어요. 확인하고 저장하면 이 내용으로 바뀌어요.'; return; }
      try { if (el.dataset.act === 'like') { const j = await act(id, 'like'); Object.assign(t, j.item); render(); }
        if (el.dataset.act === 'del') { if (!await askBox('이 팁을 지울까요? 사진도 함께 지워져요.', { title: '팁 삭제', ok: '삭제' })) return; await act(id, 'del'); items = items.filter(x => x.id !== id); render(); window.renderPat && renderPat(); toast('팁을 지웠어요'); } }
      catch (err) { toast(err.message); } });
  }
  window.Tips = {
    init, load, count: pno => { const d = digits(pno); return d ? items.filter(t => prodsOf(t).some(p => p.no === d)).length : 0; },
    open(q) { window.showPatSub && showPatSub('tip'); $('#tq').value = q || ''; render(); },
    write: (list, pname) => openForm(Array.isArray(list) ? list : (list || pname ? [{ no: digits(list || ''), name: pname || '' }] : [])), /* 여러 제품 [{no,name}] 또는 (제품번호, 이름) */ loaded: () => loaded
  };
})();
