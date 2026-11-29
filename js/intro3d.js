// 꾸러기 수첩 인트로 (5초, 캐릭터는 다리까지 나오는 전신 그림 img/full-*.webp) — 3D 방 안에서 세 명이 각자 박스를 들고 들어와
// 박스를 열어 가구를 조립하고, 납작해진 박스를 들고 나간다.
//   1번(브이)  → 큰 옷장 3칸 (안에 서랍·옷걸이 봉, 가운데 칸 문은 열어 둠)
//   2번(드릴)  → 책장 2칸
//   3번(손인사) → 책상 + 의자 (+ 모니터·스탠드)
// Three.js는 js/vendor에 함께 둠(CDN 의존 없음). 3D를 못 띄우면 인트로를 건너뜀.
const el = document.getElementById('intro');
const done = (() => { let gone = false; return () => {
  if (gone || !el) return; gone = true;
  el.classList.add('out');
  setTimeout(() => { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }, 460);
}; })();

const FREEZE = (() => { const v = new URLSearchParams(location.search).get('introAt'); return v == null ? null : +v; })(); // 테스트용: ?introAt=초
let seen = false;
try { seen = sessionStorage.getItem('kk_intro') === '1'; } catch (e) {}
if (FREEZE != null) seen = false;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!el) { /* 인트로 없음 */ }
else if (seen || reduce) { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }
else {
  try { sessionStorage.setItem('kk_intro', '1'); } catch (e) {}
  el.addEventListener('click', done);
  const giveUp = setTimeout(done, 2500);
  import('./vendor/three.module.min.js').then(T => { clearTimeout(giveUp); run(T); }).catch(done);
}

function run(THREE) {
  const END = 5.0;
  const canvas = el.querySelector('canvas');
  const W = () => el.clientWidth, H = () => el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const fit = () => {
    const a = W() / H(), v = Math.max(5.8, 8.6 / a);
    Object.assign(cam, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 });
    cam.updateProjectionMatrix(); renderer.setSize(W(), H(), false);
  };
  cam.position.set(9, 8.5, 9); cam.lookAt(0, 0.7, 0); fit();
  addEventListener('resize', fit);

  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x9a8a78, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(6, 10, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0008; scene.add(sun);

  const mat = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const mesh = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; };
  const put = (w, h, d, m, x, y, z, parent = scene) => { const o = mesh(w, h, d, m); o.position.set(x, y, z); parent.add(o); return o; };

  // ---------- 방 ----------
  const floorTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ['#c79f72', '#bf966a', '#cba679', '#c39b6e'][i % 4]; g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = 'rgba(80,50,20,.18)'; g.fillRect(0, i * 32, 256, 1.5); g.fillRect((i * 97) % 256, i * 32, 1.5, 32);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const room = new THREE.Group(); scene.add(room);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, 7), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 }));
  floor.position.y = -0.1; floor.receiveShadow = true; room.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.95, emissive: 0x2a2520, emissiveIntensity: 0.25 });
  put(7, 3.2, 0.2, wallM, 0, 1.6, -3.6, room); put(0.2, 3.2, 7, wallM, -3.6, 1.6, 0, room);
  const white = mat(0xffffff);
  put(7, 0.12, 0.05, white, 0, 0.06, -3.48, room); put(0.05, 0.12, 7, white, -3.48, 0.06, 0, room);
  put(1.8, 1.3, 0.06, white, 1.6, 1.85, -3.47, room);
  put(1.6, 1.1, 0.04, new THREE.MeshStandardMaterial({ color: 0xbfe0f2, roughness: 0.2, emissive: 0x8fc4e0, emissiveIntensity: 0.35 }), 1.6, 1.85, -3.43, room);
  put(0.04, 1.1, 0.05, white, 1.6, 1.85, -3.42, room);
  put(2.4, 0.02, 1.6, mat(0xd9c4a8, 1), 0.6, 0.01, 0.9, room);
  put(0.5, 0.6, 0.5, mat(0xd8cfc2), 2.9, 0.3, -2.9, room);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat(0x6f9f62)); leaf.position.set(2.9, 0.95, -2.9); leaf.castShadow = true; room.add(leaf);

  // ---------- 가구 부품: 박스에서 튀어나와 포물선을 그리며 제자리로 ----------
  const WH = mat(0xf7f5f0, 0.7), WH2 = mat(0xfbfaf6, 0.5), WD = mat(0xb98a5e, 0.75), DK = mat(0x3a3d44, 0.6), GR = mat(0x9aa0a8, 0.45);
  const parts = [];
  const part = (obj, crewI, t, extra = {}) => {
    obj.visible = false; scene.add(obj);
    parts.push({ obj, crewI, t, to: obj.position.clone(), ...extra });
  };
  const P = (w, h, d, m, x, y, z, crewI, t) => { const o = mesh(w, h, d, m); o.position.set(x, y, z); part(o, crewI, t); return o; };

  // 1번: 옷장 3칸 (왼쪽 벽). 칸마다 옆판·상하판·뒤판 → 서랍 2개 → 옷걸이 봉, 마지막에 문 2짝씩
  {
    const fx = -2.92, cx = -3.21, D = 0.58, Hh = 2.3; let t = 1.0;
    for (const c of [-1.6, -0.6, 0.4]) {
      P(D, Hh, 0.03, WH, cx, Hh / 2, c - 0.49, 0, t); P(D, Hh, 0.03, WH, cx, Hh / 2, c + 0.49, 0, t += 0.05);
      P(D, 0.04, 1.0, WH, cx, Hh - 0.02, c, 0, t += 0.05); P(D, 0.06, 1.0, WH, cx, 0.03, c, 0, t += 0.04);
      P(0.02, Hh, 1.0, WH, -3.49, Hh / 2, c, 0, t += 0.04);
      for (const y of [0.22, 0.56]) { // 서랍
        P(0.5, 0.26, 0.9, WH, cx + 0.02, y, c, 0, t += 0.05);
        P(0.03, 0.28, 0.92, WH2, fx - 0.02, y, c, 0, t += 0.02);
        P(0.03, 0.03, 0.22, GR, fx - 0.05, y + 0.06, c, 0, t += 0.01);
      }
      P(0.04, 0.04, 0.9, GR, cx, 1.95, c, 0, t += 0.04); // 옷걸이 봉
      t += 0.04;
    }
    t = 3.0; // 문(경첩 그룹): 열린 채로 붙고, 3.55초부터 닫힘 — 가운데 칸은 열어 둬서 서랍이 보이게
    for (const [c, keepOpen] of [[-1.6, false], [-0.6, true], [0.4, false]]) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(fx + 0.02, Hh / 2, c + side * 0.49);
        const d = mesh(0.03, Hh - 0.06, 0.48, WH2); d.position.z = -side * 0.245; g.add(d);
        const h = mesh(0.03, 0.28, 0.03, GR); h.position.set(0.03, 0.05, -side * 0.44); g.add(h);
        const open = side * -1.5, fin = keepOpen ? side * -1.15 : 0;
        g.rotation.y = open; part(g, 0, t, { ryOpen: open, ryFin: fin, door: true });
        t += 0.05;
      }
    }
  }
  // 2번: 책장 2칸 (뒷벽 왼쪽)
  {
    const z = -3.33; let t = 1.0;
    for (const x of [-2.56, -1.74]) {
      P(0.03, 2.0, 0.28, WH, x - 0.4, 1.0, z, 1, t); P(0.03, 2.0, 0.28, WH, x + 0.4, 1.0, z, 1, t += 0.06);
      P(0.8, 2.0, 0.02, WH, x, 1.0, -3.47, 1, t += 0.06);
      for (let i = 0; i < 5; i++) P(0.78, 0.04, 0.27, WH, x, 0.05 + i * 0.47, z, 1, t += 0.05);
      t += 0.05;
    }
    const bookC = [0xd9534f, 0x3f7cc4, 0xf0b23c, 0x5aa36b, 0x8a6bb8, 0xe07a3f];
    for (const x of [-2.56, -1.74]) for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++)
      P(0.12, 0.34 - (i % 2) * 0.05, 0.2, mat(bookC[(i + r * 2 + (x > -2 ? 1 : 0)) % 6]), x - 0.24 + i * 0.16, 0.49 + r * 0.47 + 0.18 - (i % 2) * 0.025, z + 0.01, 1, t += 0.018);
  }
  // 3번: 책상 + 의자 + 모니터 + 스탠드 (창가)
  {
    const dx = 1.6, dz = -2.9; let t = 1.0;
    for (const [ix, iz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) P(0.07, 0.72, 0.07, DK, dx + ix, 0.36, dz + iz, 2, t += 0.12);
    P(1.6, 0.06, 0.8, WD, dx, 0.75, dz, 2, t += 0.2);
    P(0.5, 0.18, 0.7, WD, dx + 0.45, 0.62, dz, 2, t += 0.15);
    const cx = dx, cz = dz + 0.9; t += 0.15;
    for (const [ix, iz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) P(0.05, 0.44, 0.05, DK, cx + ix, 0.22, cz + iz, 2, t += 0.08);
    P(0.5, 0.06, 0.5, mat(0xff8a3d, 0.6), cx, 0.47, cz, 2, t += 0.15);
    P(0.5, 0.5, 0.06, mat(0xff8a3d, 0.6), cx, 0.75, cz + 0.24, 2, t += 0.15);
    P(0.05, 0.18, 0.05, DK, dx, 0.87, dz - 0.25, 2, t += 0.15); P(0.62, 0.38, 0.04, DK, dx, 1.08, dz - 0.25, 2, t += 0.08);
    P(0.05, 0.4, 0.05, GR, dx + 0.6, 0.98, dz - 0.2, 2, t += 0.12); P(0.22, 0.1, 0.22, mat(0xffe08a, 0.4), dx + 0.6, 1.2, dz - 0.2, 2, t += 0.06);
  }

  // ---------- 꾸러기 세 명: 각자 박스를 들고 들어와 자기 자리에서만 일함 ----------
  const crew = [
    { src: 'img/full-a.webp', h: 1.75, ar: 0.40, box: [-2.2, -0.6], work: [[-2.25, -1.7], [-2.25, 0.5]],
      in: [[3.6, 3.8, 0], [-1.85, -0.6, 0.95]], out: [[-1.85, -0.6, 3.75], [3.8, 2.6, 4.55]] },
    { src: 'img/full-b.webp', h: 1.42, ar: 0.37, box: [-2.15, -2.45], work: [[-2.6, -2.75], [-1.6, -2.75]],
      in: [[3.8, 1.6, 0.1], [-1.55, -2.2, 1.0]], out: [[-1.55, -2.2, 3.8], [3.9, 1.0, 4.6]] },
    { src: 'img/full-c.webp', h: 1.42, ar: 0.46, box: [0.45, -1.6], work: [[0.7, -2.1], [2.4, -1.9]],
      in: [[3.8, 0.0, 0.05], [0.9, -1.35, 0.9]], out: [[0.9, -1.35, 3.7], [3.9, -0.2, 4.5]] },
  ];
  const loader = new THREE.TextureLoader();
  const boxM = mat(0xc9a06a, 0.95), tapeM = mat(0xe8d3a8, 0.8);
  crew.forEach(c => {
    const tx = loader.load(c.src); tx.colorSpace = THREE.SRGBColorSpace;
    c.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true })); c.s.center.set(0.5, 0); scene.add(c.s);
    const img = new Image(); img.onload = () => { c.ar = img.width / img.height; }; img.src = c.src;
    c.sh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.22, depthWrite: false }));
    c.sh.rotation.x = -Math.PI / 2; c.sh.position.y = 0.012; scene.add(c.sh);
    c.boxG = new THREE.Group(); scene.add(c.boxG);
    c.boxBody = mesh(0.9, 0.55, 0.42, boxM); c.boxG.add(c.boxBody);
    c.tape = mesh(0.92, 0.08, 0.44, tapeM); c.tape.position.y = 0.2; c.boxG.add(c.tape);
  });
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const smooth = k => k * k * (3 - 2 * k);
  const back = k => { const s = 1.6; return 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2); };
  const along = (seg, s) => { const [a, b] = seg; const k = smooth(clamp01((s - a[2]) / (b[2] - a[2]))); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), b[0] - a[0] + (a[1] - b[1])]; };

  const words = ['뚝!', '딱!', '뚝딱!', '척!', '쾅쾅'];
  const pop = (v3, i) => {
    const v = v3.clone().project(cam);
    const sp = document.createElement('span'); sp.className = 'bang'; sp.textContent = words[i % words.length];
    sp.style.left = ((v.x + 1) / 2 * W()) + 'px'; sp.style.top = ((1 - v.y) / 2 * H() - 18) + 'px';
    el.appendChild(sp); setTimeout(() => sp.remove(), 520);
  };

  const t0 = performance.now(); let popped = 0;
  el.classList.add('live');
  (function frame(now) {
    if (!el.isConnected) { renderer.dispose(); return; }
    const s = FREEZE ?? (now - t0) / 1000;
    room.position.y = s < 0.3 ? -0.4 * (1 - s / 0.3) : 0;

    crew.forEach((c, i) => {
      let x, z, dir = 0, moving = false, carry = null;
      if (s < c.in[1][2]) { [x, z, dir] = along(c.in, s); moving = s > c.in[0][2]; carry = 'full'; }
      else if (s < c.out[0][2]) { // 자기 자리 안에서만 왔다갔다
        const p = (s - c.in[1][2]) * 1.1 + i * 0.7, k = (Math.sin(p * Math.PI) + 1) / 2;
        x = lerp(c.work[0][0], c.work[1][0], k); z = lerp(c.work[0][1], c.work[1][1], k);
        dir = Math.cos(p * Math.PI) * ((c.work[1][0] - c.work[0][0]) + (c.work[0][1] - c.work[1][1])); moving = true;
      } else if (s < c.out[1][2]) { [x, z, dir] = along(c.out, s); moving = true; carry = 'flat'; }
      else { [x, z] = [c.out[1][0], c.out[1][1]]; }
      const gone = s >= c.out[1][2] - 0.02;
      c.s.visible = c.sh.visible = !gone;
      c.s.position.set(x, moving ? Math.abs(Math.sin(s * 15 + i)) * 0.12 : 0, z);
      c.sh.position.set(x, 0.012, z);
      if (dir > 0.01) c.face = 1; else if (dir < -0.01) c.face = -1;
      const w = c.h * c.ar; c.s.scale.set((c.face || 1) * w, c.h, 1);
      const B = c.boxG;
      if (carry === 'full') { B.visible = true; B.position.set(x + 0.32, 0.62 + c.s.position.y, z + 0.32); B.rotation.set(0, 0.785, 0); B.scale.set(1, 1, 1); c.tape.visible = true; }
      else if (carry === 'flat') { B.visible = !gone; B.position.set(x + 0.3, 0.7 + c.s.position.y, z + 0.3); B.rotation.set(0, 0.785, 0); B.scale.set(0.95, 1.0, 0.12); c.tape.visible = false; }
      else if (s < c.out[0][2]) { // 내려놓은 박스: 열리고 부품이 빠져나가며 납작해짐
        B.visible = true; B.rotation.set(0, 0.785, 0);
        const open = clamp01((s - c.in[1][2] - 0.05) / 0.3), flat = clamp01((s - 1.2) / 2.2);
        B.scale.set(1 + open * 0.05, lerp(1, 0.12, flat), 1); B.position.set(c.box[0], 0.28 * lerp(1, 0.12, flat), c.box[1]);
        c.tape.visible = open < 0.5;
      } else B.visible = false;
    });

    parts.forEach(p => {
      const k = (s - p.t) / 0.34;
      if (k <= 0) { p.obj.visible = false; return; }
      p.obj.visible = true;
      const c = crew[p.crewI], e = back(clamp01(k)), kk = clamp01(k);
      p.obj.position.set(lerp(c.box[0], p.to.x, kk), lerp(0.3, p.to.y, e) + Math.sin(Math.PI * kk) * 0.9, lerp(c.box[1], p.to.z, kk));
      p.obj.scale.setScalar(0.5 + 0.5 * kk);
      if (p.door) p.obj.rotation.y = lerp(p.ryOpen, p.ryFin, smooth(clamp01((s - 3.55) / 0.35)));
      if (k >= 1 && !p.popped) { p.popped = true; if (popped++ % 6 === 0) pop(p.to, popped); }
    });

    const z = clamp01((s - 4.4) / 0.6);
    cam.zoom = 1 + smooth(z) * 0.12; cam.updateProjectionMatrix();
    if (s > 4.3) el.classList.add('fin');
    renderer.render(scene, cam);
    if (FREEZE != null) { if (now - t0 < 1500) requestAnimationFrame(frame); return; }
    if (s > END) { done(); return; }
    requestAnimationFrame(frame);
  })(t0);
}
