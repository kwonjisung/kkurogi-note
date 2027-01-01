// 다시 열었을 때 보던 자리 그대로 — 마지막 탭·스크롤·검색어를 이 기기에 기억 (12시간 동안)
(() => {
  const K = 'kk_resume', TTL = 12 * 3600e3;
  const get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const set = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} };
  const tab = () => document.body.dataset.tab;
  const saved = get(), fresh = saved.at && Date.now() - saved.at < TTL;
  const save = () => { const s = get(); s.at = Date.now(); s.tab = tab(); s.scroll = s.scroll || {}; s.scroll[tab()] = Math.round(scrollY);
    ['q', 'tq'].forEach(id => { const el = document.getElementById(id); if (el) s[id] = el.value; }); set(s); };
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('hashchange', () => { const s = get(); s.at = Date.now(); s.tab = location.hash.slice(1) || tab(); set(s); });
  if (!fresh) return;
  // 검색어
  ['q', 'tq'].forEach(id => { const el = document.getElementById(id); if (el && saved[id] && !el.value) { el.value = saved[id]; el.dispatchEvent(new Event('input', { bubbles: true })); } });
  // 탭 (주소에 #탭이 없을 때만)
  const views = [...document.querySelectorAll('.tabs a[href^="#"]')].map(a => a.getAttribute('href').slice(1));
  if (!location.hash && saved.tab && views.includes(saved.tab) && saved.tab !== tab()) location.replace('#' + saved.tab);
  // 스크롤 (화면이 다 그려진 뒤)
  const y = (saved.scroll || {})[saved.tab];
  if (y > 0) { const go = () => setTimeout(() => scrollTo(0, y), 350);
    if (document.getElementById('intro')) addEventListener('kk:intro-end', go, { once: true }); else go(); }
})();

// 새 버전을 받아 두면 작은 안내 — 누르면 바로 새로고침
navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'kk:update' || document.getElementById('kkUpd')) return;
  const b = document.createElement('button'); b.id = 'kkUpd'; b.type = 'button'; b.textContent = '✨ 새 버전이 준비됐어요 · 눌러서 적용';
  b.style.cssText = 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;border:0;border-radius:999px;padding:10px 16px;font-weight:700;font-size:13px;color:#1a1205;background:#ffb347;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer';
  b.onclick = () => location.reload(); document.body.appendChild(b);
});
