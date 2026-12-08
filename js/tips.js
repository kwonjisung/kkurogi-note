/* 조립 Tip 게시판 (제품 탭 → 🔧 조립 Tip) — 사진(최대 3장)과 글을 올려 모임원 모두가 함께 보는 공용 게시판.
   서버: /api/tips (netlify/functions/tips.mjs). 글쓴이 확인은 기기 번호(kk_vid)로, 같은 기기에서만 삭제 가능.
   window.Tips = { load(), count(pno) → 그 제품번호의 팁 수, open(q) → 조립 Tip 화면으로 가서 검색 } */
(() => {
  const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VID = (() => { try { let v = localStorage.getItem('kk_vid'); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem('kk_vid', v); } return v; } catch (e) { return 'anon' + Date.now(); } })();
  const digits = v => String(v || '').replace(/\D/g, ''), fmtNo = d => d.length === 8 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}` : d;
  let items = [], loaded = false, busy = false, open1 = null;
  const ago = t => { const m = (Date.now() - new Date(t)) / 6e4; return m < 1 ? '방금' : m < 60 ? `${Math.round(m)}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${new Date(t).getMonth() + 1}/${new Date(t).getDate()}`; };
  const img = k => `/api/tips?img=${encodeURIComponent(k)}`;

  async function load() {
    try { const r = await fetch('/api/tips?me=' + encodeURIComponent(VID), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); items = (await r.json()).items || []; loaded = true; }
    catch (e) { if (!loaded) $('#tipList').innerHTML = `<div class="empty">조립 Tip을 불러오지 못했어요. 배포된 사이트에서 다시 열어 주세요.</div>`; return; }
    render(); window.renderPat && renderPat();
  }
  function render() {
    const q = $('#tq').value.trim().toLowerCase(), qd = digits(q);
    const list = items.filter(t => !q || [t.title, t.body, t.pname, t.author].join(' ').toLowerCase().includes(q) || (qd.length >= 3 && t.pno.includes(qd)));
    $('#tCount').textContent = loaded ? `${list.length}개` : '';
    $('#tipList').innerHTML = !loaded ? '<div class="empty">불러오는 중…</div>' : !list.length ? `<div class="empty">${q ? `'${esc(q)}'에 맞는 팁이 없어요.` : '아직 올라온 팁이 없어요. 첫 팁을 올려 보세요!'}</div>` :
      list.map(t => { const on = open1 === t.id; return `<article class="tip${on ? ' on' : ''}" data-id="${esc(t.id)}">
        <div class="tipH" data-act="toggle">${t.photos[0] ? `<img src="${img(t.photos[0])}" alt="" loading="lazy">` : '<span class="noimg">🔧</span>'}
          <div class="tipT"><b>${esc(t.title)}</b>${t.pno || t.pname ? `<small class="tp">📦 ${esc([t.pname, t.pno && fmtNo(t.pno)].filter(Boolean).join(' · '))}</small>` : ''}
          <small class="tm">${esc(t.author)} · ${ago(t.ts)} · 👍 ${t.likes}${t.photos.length > 1 ? ` · 📷 ${t.photos.length}` : ''}</small></div></div>
        ${on ? `<div class="tipB"><p>${esc(t.body).replace(/\n/g, '<br>')}</p>${t.photos.length ? `<div class="tipImgs">${t.photos.map(k => `<a href="${img(k)}" target="_blank" rel="noopener"><img src="${img(k)}" alt="팁 사진" loading="lazy"></a>`).join('')}</div>` : ''}
          <div class="tipA"><button type="button" class="btn${t.liked ? ' pri' : ''}" data-act="like">👍 도움돼요 ${t.likes}</button>${t.mine ? '<button type="button" class="x" data-act="del">삭제</button>' : ''}</div></div>` : ''}</article>`; }).join('');
  }
  // 사진 줄이기: 긴 변 1280px, JPEG 0.8 (보통 150~300KB)
  const shrink = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .8)); };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('사진을 열 수 없어요')); }; im.src = u; });
  let shots = [];
  const drawShots = () => { $('#tShots').innerHTML = shots.map((s, i) => `<span><img src="${s}" alt=""><button type="button" data-rm="${i}" aria-label="사진 빼기">✕</button></span>`).join('') + (shots.length < 3 ? '<label class="tAdd">＋ 사진<input type="file" id="tFile" accept="image/*" multiple hidden></label>' : ''); };
  function openForm(pno, pname) {
    const m = $('#tipModal'), f = $('#tipForm'); f.reset(); shots = []; drawShots(); $('#tMsg').textContent = '';
    try { f.author.value = localStorage.getItem('kk_tipname') || ''; } catch (e) {}
    if (pno) f.pno.value = fmtNo(digits(pno)); if (pname) f.pname.value = pname;
    m.hidden = false; setTimeout(() => f.title.focus(), 50);
  }
  async function submit(e) {
    e.preventDefault(); if (busy) return; const f = $('#tipForm'), msg = $('#tMsg');
    if (!f.title.value.trim() || !f.body.value.trim()) { msg.textContent = '제목과 내용을 적어 주세요'; return; }
    busy = true; f.querySelector('[type=submit]').disabled = true; msg.textContent = '올리는 중…';
    try { localStorage.setItem('kk_tipname', f.author.value.trim()); } catch (e) {}
    try { const r = await fetch('/api/tips', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'add', vid: VID, title: f.title.value, body: f.body.value, pno: f.pno.value, pname: f.pname.value, author: f.author.value, photos: shots }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `서버 오류 (${r.status})`);
      items.unshift(j.item); open1 = j.item.id; $('#tipModal').hidden = true; $('#tq').value = ''; render(); window.renderPat && renderPat(); window.toast && toast('조립 Tip을 올렸어요'); window.KLOG && KLOG.add('info', '조립 Tip 올림');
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
    $('#tShots').addEventListener('change', async e => { if (e.target.id !== 'tFile') return; const fs = [...e.target.files].slice(0, 3 - shots.length);
      for (const f of fs) { try { shots.push(await shrink(f)); } catch (err) { $('#tMsg').textContent = err.message; } } drawShots(); });
    $('#tShots').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { shots.splice(+b.dataset.rm, 1); drawShots(); } });
    $('#tipList').addEventListener('click', async e => { const el = e.target.closest('[data-act]'), card = e.target.closest('.tip'); if (!el || !card) return; const id = card.dataset.id, t = items.find(x => x.id === id);
      if (el.dataset.act === 'toggle') { open1 = open1 === id ? null : id; render(); return; }
      try { if (el.dataset.act === 'like') { const j = await act(id, 'like'); Object.assign(t, j.item); render(); }
        if (el.dataset.act === 'del') { if (!await askBox('이 팁을 지울까요? 사진도 함께 지워져요.', { title: '팁 삭제', ok: '삭제' })) return; await act(id, 'del'); items = items.filter(x => x.id !== id); render(); window.renderPat && renderPat(); toast('팁을 지웠어요'); } }
      catch (err) { toast(err.message); } });
  }
  window.Tips = {
    init, load, count: pno => { const d = digits(pno); return d ? items.filter(t => t.pno === d).length : 0; },
    open(q) { window.showPatSub && showPatSub('tip'); $('#tq').value = q || ''; render(); },
    write: (pno, pname) => openForm(pno, pname), loaded: () => loaded
  };
})();
