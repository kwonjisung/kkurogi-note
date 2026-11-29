// 꾸러기 수첩 인트로 — 3D 방 안에서 꾸러기들이 옷장·책장·책상·의자를 하나씩 뚝딱 조립하고 빠진다 (약 4.5초)
// 그림체: 로우폴리 3D 미니어처(빛·그림자), Three.js는 js/vendor에 함께 둠(CDN 의존 없음). 실패하면 인트로를 바로 건너뜀.
const el = document.getElementById('intro');
const done = (() => { let gone = false; return () => {
  if (gone || !el) return; gone = true;
  el.classList.add('out');
  setTimeout(() => { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }, 460);
}; })();

let seen = false;
try { seen = sessionStorage.getItem('kk_intro') === '1'; } catch (e) {}
if (/introAt=/.test(location.search)) seen = false;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!el) { /* 인트로 없음 */ }
else if (seen || reduce) { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }
else {
  try { sessionStorage.setItem('kk_intro', '1'); } catch (e) {}
  el.addEventListener('click', done);
  const giveUp = setTimeout(done, 2500); // 2.5초 안에 3D를 못 띄우면 건너뜀
  import('./vendor/three.module.min.js')
    .then(THREE => { clearTimeout(giveUp); run(THREE); })
    .catch(done);
}

function run(THREE) {
  const canvas = el.querySelector('canvas');
  const W = () => el.clientWidth, H = () => el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H(), false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // 아이소메트릭 카메라 (참고 이미지처럼 위에서 비스듬히)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const fit = () => {
    const a = W() / H(), v = Math.max(5.8, 8.6 / a); // 방이 화면 가로를 꽉 채우게(모서리만 살짝 잘림)
    cam.left = -v * a / 2; cam.right = v * a / 2; cam.top = v / 2; cam.bottom = -v / 2;
    cam.updateProjectionMatrix(); renderer.setSize(W(), H(), false);
  };
  cam.position.set(9, 8.5, 9); cam.lookAt(0, 0.7, 0); fit();
  addEventListener('resize', fit);

  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x9a8a78, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(6, 10, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0008; scene.add(sun);

  const mat = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  };

  // 바닥 나무결 텍스처 (캔버스로 그림)
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ['#c79f72', '#bf966a', '#cba679', '#c39b6e'][i % 4]; g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = 'rgba(80,50,20,.18)'; g.fillRect(0, i * 32, 256, 1.5);
      g.fillRect((i * 97) % 256, i * 32, 1.5, 32);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  // 방: 바닥 + 뒷벽 + 왼쪽 벽 + 걸레받이 + 창문 + 러그
  const room = new THREE.Group(); scene.add(room);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 7), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  floor.position.y = -0.1; floor.receiveShadow = true; room.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.95, emissive: 0x2a2520, emissiveIntensity: 0.25 });
  box(7, 3.2, 0.2, wallM, 0, 1.6, -3.6, room);        // 뒷벽
  box(0.2, 3.2, 7, wallM, -3.6, 1.6, 0, room);        // 왼쪽 벽
  const base = mat(0xffffff);
  box(7, 0.12, 0.05, base, 0, 0.06, -3.48, room); box(0.05, 0.12, 7, base, -3.48, 0.06, 0, room);
  box(1.8, 1.3, 0.06, mat(0xffffff), 1.6, 1.85, -3.47, room);                 // 창틀
  box(1.6, 1.1, 0.04, new THREE.MeshStandardMaterial({ color: 0xbfe0f2, roughness: 0.2, emissive: 0x8fc4e0, emissiveIntensity: 0.35 }), 1.6, 1.85, -3.43, room);
  box(0.04, 1.1, 0.05, mat(0xffffff), 1.6, 1.85, -3.42, room);
  box(2.6, 0.02, 1.8, mat(0xd9c4a8, 1), 0.8, 0.01, 0.6, room);                // 러그
  box(0.5, 0.6, 0.5, mat(0xd8cfc2), 2.8, 0.3, -2.9, room);                    // 화분
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat(0x6f9f62)); leaf.position.set(2.8, 0.95, -2.9); leaf.castShadow = true; room.add(leaf);

  // 가구 부품 (나타날 순서대로). 각 부품은 위에서 떨어지며 통 튀어 자리 잡는다.
  const WH = mat(0xf7f5f0, 0.7), WD = mat(0xb98a5e, 0.75), DK = mat(0x3a3d44, 0.6), GR = mat(0x9aa0a8, 0.5);
  const parts = [];
  const P = (w, h, d, m, x, y, z, t) => { const o = box(w, h, d, m, x, y, z); o.visible = false; parts.push({ o, t, y, x, z }); return o; };
  let t = 0.35;
  // ① 책장 (뒷벽 왼쪽) — 옆판·뒤판·선반·책
  const bx = -1.6, bz = -3.25;
  P(0.06, 2.0, 0.6, WH, bx - 0.47, 1.0, bz, t); P(0.06, 2.0, 0.6, WH, bx + 0.47, 1.0, bz, t += 0.08);
  P(1.0, 2.0, 0.03, WH, bx, 1.0, bz - 0.28, t += 0.08);
  for (let i = 0; i < 5; i++) P(0.9, 0.05, 0.56, WH, bx, 0.06 + i * 0.47, bz, t += 0.06);
  const bookC = [0xd9534f, 0x3f7cc4, 0xf0b23c, 0x5aa36b, 0x8a6bb8, 0xe07a3f];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) P(0.12, 0.34 - (i % 2) * 0.05, 0.4, mat(bookC[(i + r * 2) % 6]), bx - 0.3 + i * 0.15, 0.27 + r * 0.47 + 0.47 - (i % 2) * 0.025, bz + 0.02, t += 0.012);
  // ② 큰 옷장 (왼쪽 벽) — 몸통·문 2짝·손잡이
  const wx = -3.2, wz = -0.7; t += 0.12;
  P(0.6, 2.4, 1.0, WH, wx, 1.2, wz - 0.52, t); P(0.6, 2.4, 1.0, WH, wx, 1.2, wz + 0.52, t += 0.1);
  P(0.04, 2.3, 0.98, mat(0xfbfaf6, 0.5), wx + 0.32, 1.2, wz - 0.52, t += 0.12); P(0.04, 2.3, 0.98, mat(0xfbfaf6, 0.5), wx + 0.32, 1.2, wz + 0.52, t += 0.1);
  P(0.04, 0.3, 0.03, GR, wx + 0.36, 1.25, wz - 0.06, t += 0.08); P(0.04, 0.3, 0.03, GR, wx + 0.36, 1.25, wz + 0.06, t += 0.04);
  // ③ 책상 + 의자 + 모니터 + 스탠드 (창가)
  const dx = 1.6, dz = -2.7; t += 0.12;
  for (const [ix, iz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) P(0.07, 0.72, 0.07, DK, dx + ix, 0.36, dz + iz, t += 0.05);
  P(1.6, 0.06, 0.8, WD, dx, 0.75, dz, t += 0.1);
  P(0.6, 0.38, 0.04, DK, dx, 1.07, dz - 0.25, t += 0.1); P(0.05, 0.18, 0.05, DK, dx, 0.86, dz - 0.25, t += 0.03); // 모니터
  P(0.05, 0.4, 0.05, GR, dx + 0.6, 0.98, dz - 0.2, t += 0.06); P(0.22, 0.1, 0.22, mat(0xffe08a, 0.4), dx + 0.6, 1.2, dz - 0.2, t += 0.04); // 스탠드
  const cx = dx, cz = dz + 0.85; t += 0.08;
  for (const [ix, iz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) P(0.05, 0.44, 0.05, DK, cx + ix, 0.22, cz + iz, t += 0.03);
  P(0.5, 0.06, 0.5, mat(0xff8a3d, 0.6), cx, 0.47, cz, t += 0.08); P(0.5, 0.5, 0.06, mat(0xff8a3d, 0.6), cx, 0.75, cz + 0.24, t += 0.08); // 의자
  const buildEnd = t + 0.3;

  // 꾸러기들: 그림 스프라이트(카메라를 항상 바라봄). 키 차이 반영. 만드는 가구 쪽으로 왔다갔다.
  const loader = new THREE.TextureLoader();
  const crew = [
    { src: 'img/peek-a.webp', h: 1.35, path: [[-0.4, 1.8, 0], [-1.6, -2.3, 0.6], [-2.3, -0.7, 1.7], [0.4, -1.6, 2.6], [1.2, 1.4, 3.6]] },
    { src: 'img/peek-b.webp', h: 1.08, path: [[2.6, 2.2, 0], [-1.1, -2.2, 0.8], [-2.4, 0.1, 1.9], [1.6, -1.7, 2.8], [0.2, 1.6, 3.6]] },
    { src: 'img/peek-c.webp', h: 1.08, path: [[0.8, 2.6, 0], [-2.0, -2.0, 1.0], [-2.3, -1.4, 1.6], [2.4, -1.6, 2.5], [2.1, 1.0, 3.6]] },
  ].map(c => {
    const tx = loader.load(c.src); tx.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true }));
    s.center.set(0.5, 0); scene.add(s);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; scene.add(sh); c.sh = sh;
    tx.onUpdate = () => {}; c.s = s; c.ar = 0.55; // 그림 비율(가로/세로)은 로드 뒤에 맞춤
    const img = new Image(); img.onload = () => { c.ar = img.width / img.height; }; img.src = c.src;
    return c;
  });
  const lerp = (a, b, k) => a + (b - a) * k;
  const at = (path, time) => {
    if (time <= path[0][2]) return [path[0][0], path[0][1], 0];
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, z0, t0] = path[i], [x1, z1, t1] = path[i + 1];
      if (time <= t1) { const k = (time - t0) / (t1 - t0); return [lerp(x0, x1, k), lerp(z0, z1, k), x1 - x0 + (z0 - z1)]; }
    }
    const l = path[path.length - 1]; return [l[0], l[1], 0];
  };

  // 뚝딱 글자: 부품이 자리 잡을 때 화면 위치에 잠깐 표시
  const words = ['뚝!', '딱!', '뚝딱!', '쾅쾅', '척!'];
  const pop = (o, i) => {
    const v = o.position.clone().project(cam);
    const sp = document.createElement('span'); sp.className = 'bang'; sp.textContent = words[i % words.length];
    sp.style.left = ((v.x + 1) / 2 * W()) + 'px'; sp.style.top = ((1 - v.y) / 2 * H() - 20) + 'px';
    el.appendChild(sp); setTimeout(() => sp.remove(), 520);
  };
  const ease = k => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }; // 살짝 튀는 착지

  const FREEZE = (() => { const v = new URLSearchParams(location.search).get('introAt'); return v == null ? null : +v; })();
  const t0 = performance.now(); let popped = 0; const END = buildEnd + 1.0;
  el.classList.add('live');
  (function frame(now) {
    if (!el.isConnected) { renderer.dispose(); return; }
    const s = FREEZE ?? (now - t0) / 1000;
    room.position.y = s < 0.3 ? -0.4 * (1 - s / 0.3) : 0;
    parts.forEach((p, i) => {
      const k = (s - p.t) / 0.32;
      if (k <= 0) { p.o.visible = false; return; }
      p.o.visible = true;
      const e = Math.min(1, ease(Math.min(k, 1)));
      p.o.position.y = p.y + (1 - e) * 2.4;
      p.o.scale.setScalar(0.6 + 0.4 * Math.min(1, k * 1.4));
      if (k >= 1 && !p.popped) { p.popped = true; if (popped++ % 4 === 0) pop(p.o, popped); }
    });
    crew.forEach((c, i) => {
      const [x, z, dir] = at(c.path, s);
      const moving = dir !== 0 && s < c.path[c.path.length - 1][2];
      c.s.position.set(x, moving ? Math.abs(Math.sin(s * 16 + i)) * 0.14 : 0, z); c.sh.position.x = x; c.sh.position.z = z;
      const w = c.h * c.ar; c.s.scale.set(dir < 0 ? -w : w, c.h, 1);
      if (dir > 0) c.face = 1; else if (dir < 0) c.face = -1;
      if (!moving && c.face) c.s.scale.x = c.face * w;
    });
    // 다 만들면 카메라가 살짝 다가가며 마무리
    const z = s > buildEnd ? Math.min(1, (s - buildEnd) / 0.8) : 0;
    cam.zoom = 1 + z * 0.12; cam.updateProjectionMatrix();
    if (s > buildEnd + 0.15) el.classList.add('fin');
    renderer.render(scene, cam);
    if (FREEZE != null) { if (now - t0 < 1500) requestAnimationFrame(frame); return; }
    if (s > END) { done(); return; }
    requestAnimationFrame(frame);
  })(t0);
}
