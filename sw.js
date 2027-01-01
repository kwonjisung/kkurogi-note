// 꾸러기 수첩 서비스 워커 — 화면을 이 기기에 저장해 두고 바로 띄운다 (약 2MB).
// · 화면·코드·이미지: 저장본을 먼저 보여 주고, 인터넷이 되면 뒤에서 새 버전을 받아 둔다 (다음에 열 때 반영).
// · data/*.json (요금표·PAT·공지): 인터넷 우선, 안 되면 저장본.
// · /api, /.netlify 등 서버 기능: 저장하지 않고 그대로 인터넷으로.
const CACHE = 'kk-v1'; // 파일 목록(CORE)을 바꾸면 숫자를 올릴 것
const CORE = ['/', '/index.html', '/privacy.html', '/manifest.webmanifest',
  '/js/gsheet.js', '/js/intro-sfx.js', '/js/intro3d.js', '/js/notice.js', '/js/pat-store.js', '/js/tips.js', '/js/vault.js', '/js/resume.js',
  '/js/vendor/three.module.min.js', '/js/vendor/xlsx.mini.min.js',
  '/data/changelog.json', '/data/config.json', '/data/fees.json', '/data/notices.json', '/data/pat.json',
  '/img/icon-192.png', '/img/dragon.webp',
  '/img/full-a.webp', '/img/full-b.webp', '/img/full-c.webp', '/img/full-d.webp', '/img/full-e.webp',
  '/img/peek-a.webp', '/img/peek-b.webp', '/img/peek-c.webp', '/img/peek-d.webp', '/img/peek-e.webp'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const put = async (key, res) => { if (res && res.ok && res.type === 'basic') { const c = await caches.open(CACHE); await c.put(key, res.clone()); } return res; };

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|\.netlify)\//.test(url.pathname) || url.pathname === '/sw.js') return;

  // 앱 화면(주소창 ?src=home, #탭 등은 무시하고 같은 화면)
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const net = (async () => { try {
      const r = await fetch(req, { cache: 'no-cache' }); if (!r.ok) return null;
      const old = await caches.match('/index.html'), a = old && await old.clone().text(), b = await r.clone().text();
      await put('/index.html', r);
      if (old && a !== b) { // 화면이 바뀌었으면 열려 있는 창에 알림
        setTimeout(async () => { for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'kk:update' }); }, 1500);
      }
      return r;
    } catch (x) { return null; } })();
    e.waitUntil(net);
    e.respondWith(caches.match('/index.html').then(hit => hit || net.then(r => r || Response.error())));
    return;
  }
  // 요금표·PAT·공지 등 데이터: 인터넷 우선
  if (url.pathname.startsWith('/data/')) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => put(url.pathname, r))
      .catch(() => caches.match(url.pathname).then(h => h || Response.error())));
    return;
  }
  // 그 밖의 파일: 저장본 먼저, 뒤에서 갱신
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(r => put(req, r)).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return net.then(r => r || Response.error());
  }));
});
