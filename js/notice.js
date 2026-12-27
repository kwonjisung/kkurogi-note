// 🧾 세금 신고 공지 — data/notices.json 의 from~to 동안 메인 화면 맨 위 띠로. 일주일 안 보기 / 오늘만 닫기 / 상세보기
(() => {
  const box = document.getElementById('ntBar'); if (!box) return;
  const kst = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = s => new Date(s + 'T00:00');
  const W = '일월화수목금토', md = s => { const d = day(s); return `${d.getMonth() + 1}월 ${d.getDate()}일(${W[d.getDay()]})`; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ls = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} } };
  const ss = { get: k => { try { return sessionStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { sessionStorage.setItem(k, v) } catch (e) {} } };
  fetch('data/notices.json', { cache: 'no-store' }).then(r => r.json()).then(j => {
    const now = kst(), today = ymd(now);
    const live = (j.items || []).filter(n => n.from <= today && today <= n.to
      && !(Number(ls.get('kk_nt_' + n.id)) > Date.now()) && !ss.get('kk_nt_' + n.id))
      .sort((a, b) => a.due < b.due ? -1 : 1);
    const n = live[0]; if (!n) return;
    const left = Math.round((day(n.due) - day(today)) / 864e5);
    const when = today < n.start ? `${md(n.start)}부터 · ${md(n.due)}까지` : `${md(n.due)}까지 · ${left ? 'D-' + left : '오늘 마감'}`;
    box.innerHTML = `<div class="ntRow"><b>${n.icon} ${esc(n.title)} 기간${today < n.start ? '이 다가와요' : '이에요'}</b><span class="ntWhen">${esc(when)}</span>
      <button type="button" class="ntX" aria-label="오늘은 닫기">✕</button></div>
      <div class="ntAct"><label><input type="checkbox" id="ntWeek"> 일주일 동안 안 보기</label><button type="button" class="ntMore" data-open="ntModal" aria-haspopup="dialog">상세보기 ›</button></div>`;
    box.classList.toggle('hot', today >= n.start && left <= 3);
    box.hidden = false;
    document.getElementById('ntTitle').textContent = `${n.icon} ${n.title} 안내`;
    document.getElementById('ntDue').textContent = when;
    document.getElementById('ntBody').innerHTML = n.sections.map(([h, list]) =>
      `<h3>${esc(h)}</h3><ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('') +
      `<p class="ntFine">간단 안내예요. 정확한 내용은 국세청 홈택스 공지나 세무사에게 꼭 확인하세요.</p>`;
    box.querySelector('#ntWeek').addEventListener('change', e => { if (!e.target.checked) return;
      ls.set('kk_nt_' + n.id, String(Date.now() + 7 * 864e5)); box.hidden = true; window.KACT && KACT('ntweek'); });
    box.querySelector('.ntX').addEventListener('click', () => { ss.set('kk_nt_' + n.id, '1'); box.hidden = true; });
    box.querySelector('.ntMore').addEventListener('click', () => window.KACT && KACT('ntmore'));
  }).catch(() => {});
})();
