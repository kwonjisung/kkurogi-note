// 꾸러기 수첩 인트로 (약 12초: 집 밖 트럭 도착·간판 쾅·사진 6.4초 + 방 안 조립 5.5초, 손에는 망치·드릴 번갈아, 캐릭터는 다리까지 나오는 전신 그림 img/full-*.webp) — 3D 방 안에서 세 명이 각자 박스를 들고 들어와
// 가구마다 박스 3~4개를 쌓아 들고 와서 바닥에 펼쳐 놓고 조립한다.
// 조립하며 나온 잔쓰레기·충진재는 정사각형 상자에 모으고, 완성한 가구를 휴대폰으로 찰칵찰칵 찍은 뒤
// 다 깐 박스는 접어서 애착박스(정사각형 상자)에 넣고, 나갈 땐 애착박스만 들고 나간다.
// 2번은 책장을 다 만들고 책장 옆 벽에 드릴로 구멍 10개를 뚫어 벌집을 만든다.
// 3번은 축구공을 드리블하며 들어와 옆에 두고 조립하다가, 나갈 땐 지그재그로 드리블하며 나간다.
// 퇴장: 1번은 옷장 옆 벽을 망치로 뚫고 그 구멍으로, 2번은 로켓처럼 하늘로 슝, 3·4번은 걸어서.
//   1번(브이)  → 큰 옷장 3칸 (안에 서랍·옷걸이 봉, 문은 마지막에 모두 닫음)
//   2번(드릴)  → 책장 2칸 (책은 넣지 않음 — 우리 일이 아님)
//   3번(손인사) → 책상 + 의자 (+ 스탠드)
//   4번(햄버거) → 침대 (다리·옆판·머리판·갈빗살·매트리스·베개·이불)
// Three.js는 js/vendor에 함께 둠(CDN 의존 없음). 3D를 못 띄우면 인트로를 건너뜀.
import { makeSfx } from './intro-sfx.js';
const el = document.getElementById('intro');
const done = (() => { let gone = false; return () => {
  if (gone || !el) return; gone = true;
  el.classList.add('out');
  setTimeout(() => { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }, 460);
}; })();

const FREEZE = (() => { const v = new URLSearchParams(location.search).get('introAt'); return v == null ? null : +v; })(); // 테스트용: ?introAt=초
let seen = false;
// 인트로는 하루 한 번만 (한국 날짜 기준)
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
try { seen = sessionStorage.getItem('kk_intro') === '1' || localStorage.getItem('kk_intro_day') === TODAY; } catch (e) {}
if (FREEZE != null) seen = false;
// '인트로 다시 보기' 버튼: ?intro=1 로 다시 열면 한 번 더 재생하고 주소에서 표시를 지움
const replay = new URLSearchParams(location.search).get('intro') === '1';
if (replay) { seen = false; try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!el) { /* 인트로 없음 */ }
else if (seen || reduce) { el.remove(); window.dispatchEvent(new Event('kk:intro-end')); }
else {
  try { sessionStorage.setItem('kk_intro', '1'); localStorage.setItem('kk_intro_day', TODAY); } catch (e) {}
  el.addEventListener('click', done);
  const giveUp = setTimeout(done, 2500);
  import('./vendor/three.module.min.js').then(T => { clearTimeout(giveUp); run(T); }).catch(done);
}

function run(THREE) {
  const END = 5.45; // 마지막 사람이 나간 뒤(약 4.95초) 0.5초 멈췄다가 끝
  // 효과음 (영상 만들기용 멈춤 모드에선 끔). 브라우저가 막으면 '소리 켜기' 버튼으로 켬
  const sfx = FREEZE == null ? (() => { try { return makeSfx(); } catch (e) { return null; } })() : null;
  const sndBtn = el.querySelector('.snd');
  const sndLabel = () => { if (!sndBtn || !sfx) return; const off = sfx.blocked || !sfx.on; sndBtn.textContent = off ? '🔇 소리 켜기' : '🔊 소리'; sndBtn.setAttribute('aria-pressed', String(!off)); };
  if (sfx && sndBtn) {
    sndBtn.hidden = false;
    sndBtn.addEventListener('click', async e => { e.stopPropagation(); if (sfx.blocked) { await sfx.unlock(); if (!sfx.on) sfx.toggle(); } else sfx.toggle(); sndLabel(); });
    sfx.unlock().then(sndLabel); sndLabel();
    // 소리는 기본 켜짐. 브라우저가 막았으면 화면 첫 터치로 소리를 켜고(그 터치는 건너뛰기로 안 씀), 다음 터치부터 건너뛰기
    const skipTxt = el.querySelector('.skip'), orig = skipTxt ? skipTxt.textContent : '';
    setTimeout(() => { if (sfx.blocked && skipTxt) skipTxt.textContent = '화면을 누르면 소리가 켜져요'; }, 300);
    const eat = async e => {
      if (!el.isConnected) return document.removeEventListener('click', eat, true);
      if (e.target.closest && e.target.closest('.snd')) return;
      document.removeEventListener('click', eat, true);
      if (sfx.blocked) { e.stopImmediatePropagation(); e.preventDefault(); await sfx.unlock(); if (!sfx.on) sfx.toggle(); sndLabel(); if (skipTxt) skipTxt.textContent = orig; }
    };
    document.addEventListener('click', eat, true);
  }
  const canvas = el.querySelector('canvas');
  const W = () => el.clientWidth, H = () => el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  cam.position.set(9, 8.5, 9); cam.lookAt(0, 0.7, 0); cam.updateMatrixWorld();
  const roomPts = [];
  for (const x of [-3.7, 3.5]) for (const z of [-3.7, 3.5]) roomPts.push(new THREE.Vector3(x, -0.2, z));
  for (const [x, z] of [[-3.7, -3.7], [3.5, -3.7], [-3.7, 3.5]]) roomPts.push(new THREE.Vector3(x, 3.25, z));
  const fit = () => {
    const a = W() / H(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of roomPts) { const v = p.clone().applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const TOP = 0.17, BOT = 0.09, SIDE = 0.05;                         // 위 제목, 아래 안내 글자, 양옆 여백
    const V = Math.max((x1 - x0) / ((1 - 2 * SIDE) * a), (y1 - y0) / (1 - TOP - BOT));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + V * (TOP - BOT) / 2;
    Object.assign(cam, { left: cx - V * a / 2, right: cx + V * a / 2, top: cy + V / 2, bottom: cy - V / 2 });
    cam.updateProjectionMatrix(); renderer.setSize(W(), H(), false);
  };
  fit();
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
  put(2.0, 0.02, 1.4, mat(0xd9c4a8, 1), -0.4, 0.01, 1.3, room);
  put(0.5, 0.6, 0.5, mat(0xd8cfc2), 2.9, 0.3, -2.9, room);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat(0x6f9f62)); leaf.position.set(2.9, 0.95, -2.9); leaf.castShadow = true; room.add(leaf);

  // ---------- 가구 부품: 박스에서 튀어나와 포물선을 그리며 제자리로 ----------
  const WH = mat(0xf7f5f0, 0.7), WH2 = mat(0xfbfaf6, 0.5), WD = mat(0xb98a5e, 0.75), DK = mat(0x3a3d44, 0.6), GR = mat(0x9aa0a8, 0.45);
  const parts = [];
  const part = (obj, crewI, t, extra = {}) => {
    obj.visible = false; (extra.grp || scene).add(obj);
    parts.push({ obj, crewI, t, to: obj.position.clone(), ...extra });
  };
  const P = (w, h, d, m, x, y, z, crewI, t) => { const o = mesh(w, h, d, m); o.position.set(x, y, z); part(o, crewI, t); return o; };

  // 1번: 옷장 3칸 (왼쪽 벽). 몸통(옆판·상하판·뒤판)은 바닥에 눕혀서 조립 → 뒤판에 못질 탕탕 → 일으켜 세움
  //       → 세운 뒤 서랍 2개·옷걸이 봉 → 마지막에 문 2짝씩
  // 눕히기: 앞 아래 모서리(x=-2.92, y=0)를 축으로 z축 -90° → 윗판이 방 안쪽(+x)으로, 뒤판이 위를 보게
  const QID = new THREE.Quaternion(), tmpP = new THREE.Vector3();
  const WARD = { pivot: -2.92, standT: 2.2, standLen: 0.34, nails: [] };
  const wardGrp = new THREE.Group(); wardGrp.position.set(WARD.pivot, 0, 0); scene.add(wardGrp);
  {
    const fx = -2.92, cx = -3.21, D = 0.58, Hh = 2.3, px = WARD.pivot; let t = 1.0;
    const PG = (w, h, d, m, x, y, z, tt) => { const o = mesh(w, h, d, m); o.position.set(x - px, y, z); part(o, 0, tt, { grp: wardGrp }); return o; };
    for (const c of [-1.6, -0.6, 0.4]) {
      PG(D, Hh, 0.03, WH, cx, Hh / 2, c - 0.49, t); PG(D, Hh, 0.03, WH, cx, Hh / 2, c + 0.49, t += 0.04);
      PG(D, 0.04, 1.0, WH, cx, Hh - 0.02, c, t += 0.04); PG(D, 0.06, 1.0, WH, cx, 0.03, c, t += 0.04);
      PG(0.02, Hh, 1.0, WH, -3.49, Hh / 2, c, t += 0.05);
      t += 0.04;
    }
    // 뒤판 못 (칸마다 6개) — 눕힌 상태에서 위를 보는 뒤판에 하나씩 탕탕
    const nailM = mat(0x55504a, 0.4); let nt = 1.78;
    for (const c of [-1.6, -0.6, 0.4]) for (const y of [0.3, 1.15, 2.0]) for (const dz of [-0.38, 0.38]) {
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10), nailM); n.rotation.z = Math.PI / 2;
      n.position.set(-3.505 - px, y, c + dz); n.visible = false; wardGrp.add(n); WARD.nails.push({ n, t: nt }); nt += 0.022;
    }
    t = WARD.standT + WARD.standLen + 0.04; // 세운 다음: 서랍·옷걸이 봉
    for (const c of [-1.6, -0.6, 0.4]) {
      for (const y of [0.22, 0.56]) { // 서랍
        P(0.5, 0.26, 0.9, WH, cx + 0.02, y, c, 0, t += 0.03);
        P(0.03, 0.28, 0.92, WH2, fx - 0.02, y, c, 0, t += 0.015);
        P(0.03, 0.03, 0.22, GR, fx - 0.05, y + 0.06, c, 0, t += 0.01);
      }
      P(0.04, 0.04, 0.9, GR, cx, 1.95, c, 0, t += 0.03); // 옷걸이 봉
    }
  }
  {
    const fx = -2.92, Hh = 2.3; let t;
    t = 3.0; // 문(경첩 그룹): 열린 채로 붙어서 안의 서랍이 보이다가, 3.55초부터 모두 닫힘
    for (const c of [-1.6, -0.6, 0.4]) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(fx + 0.02, Hh / 2, c + side * 0.49);
        const d = mesh(0.03, Hh - 0.06, 0.48, WH2); d.position.z = -side * 0.245; g.add(d);
        const h = mesh(0.03, 0.28, 0.03, GR); h.position.set(0.03, 0.05, -side * 0.44); g.add(h);
        const open = side * -1.5, fin = 0; // 마지막엔 모든 문을 닫고 나감
        g.rotation.y = open; part(g, 0, t, { ryOpen: open, ryFin: fin, door: true });
        t += 0.05;
      }
    }
  }
  // 2번: 책장 2칸 (뒷벽 왼쪽) — 한 칸씩:
  //   ① 긴 옆판을 바닥에 눕혀 놓고 맨아래·가운데·맨위 선반을 세워 끼움 → ② 다른 옆판을 위에 덮음
  //   → ③ 통째로 일으켜 세움 → ④ 남은 선반 2개를 사이에 끼움 → 뒤판
  // 눕힌 자세: 책장의 가로(x)→위(y), 높이(y)→벽 따라 +x, 깊이(z)→-z  (뒷벽에 붙여 바닥에 옆으로 눕힘)
  const SHELF = [];
  {
    const z = -3.33, qLie = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)));
    let t = 1.0;
    for (const x of [-2.56, -1.74]) {
      const piv = new THREE.Vector3(x - 0.415, 0, -3.47), lie = new THREE.Vector3(x - 0.415, 0, -3.19);
      const g = new THREE.Group(); g.position.copy(lie); g.quaternion.copy(qLie); scene.add(g);
      const PS = (w, h, d, wx, wy, wz, tt) => { const o = mesh(w, h, d, WH); o.position.set(wx - piv.x, wy - piv.y, wz - piv.z); part(o, 1, tt, { grp: g }); };
      PS(0.03, 2.0, 0.28, x - 0.4, 1.0, z, t);                                     // ① 바닥에 눕힌 옆판
      for (const i of [0, 2, 4]) PS(0.78, 0.04, 0.27, x, 0.05 + i * 0.47, z, t += 0.05); //   맨아래·가운데·맨위 선반
      PS(0.03, 2.0, 0.28, x + 0.4, 1.0, z, t += 0.06);                             // ② 위에 덮는 옆판
      const standT = t + 0.22; SHELF.push({ g, qLie, piv, lie, t: standT, len: 0.26 }); // ③ 일으켜 세우기
      t = standT + 0.28;
      for (const i of [1, 3]) P(0.78, 0.04, 0.27, WH, x, 0.05 + i * 0.47, z, 1, t += 0.04); // ④ 남은 선반 2개
      P(0.8, 2.0, 0.02, WH, x, 1.0, -3.47, 1, t += 0.05);                          //   뒤판
      t += 0.03;
    }
  }
  // 3번: 책상 2개(마주 보게) → 바퀴 의자 2개. 위치를 옮겨 다니며 하나씩
  //   책상: 상판을 뒤집어 바닥에 → 가운데 가로 프레임 → 양쪽 기둥 → 기둥 끝 다리 받침 → 통째로 뒤집어 세움
  //   의자: 6갈래 별 모양 하판 → 바퀴 6개 끼우고 → 가운데 기둥 → 좌판(등받이 포함) 올리기
  const FLIPS = [];
  {
    let t = 1.0;
    for (const [dx, dz, yaw] of [[1.15, -2.6, -Math.PI / 2], [2.0, -2.6, Math.PI / 2]]) {
      const outer = new THREE.Group(); outer.position.set(dx, 0, dz); outer.rotation.y = yaw; scene.add(outer);
      const inner = new THREE.Group(); inner.position.y = 0.375; inner.rotation.x = Math.PI; outer.add(inner);   // 뒤집힌 상태로 시작
      const PD = (w, h, d, m, x, y, z, tt) => { const o = mesh(w, h, d, m); o.position.set(x, y - 0.375, z); part(o, 2, tt, { grp: inner }); };
      PD(1.4, 0.05, 0.7, WD, 0, 0.725, 0, t);                       // 상판 (뒤집혀 바닥에)
      PD(1.14, 0.08, 0.05, DK, 0, 0.62, 0, t += 0.08);               // 가운데 가로 프레임
      PD(0.06, 0.62, 0.06, DK, -0.6, 0.39, 0, t += 0.08); PD(0.06, 0.62, 0.06, DK, 0.6, 0.39, 0, t += 0.06); // 양쪽 기둥
      PD(0.07, 0.06, 0.62, DK, -0.6, 0.04, 0, t += 0.07); PD(0.07, 0.06, 0.62, DK, 0.6, 0.04, 0, t += 0.06); // 다리 받침
      FLIPS.push({ outer, inner, t: t + 0.12, len: 0.3 }); t += 0.45;  // 뒤집어 세우기
    }
    const SEAT = mat(0xff8a3d, 0.6);
    for (const [cx, cz, face] of [[0.45, -2.6, 1], [2.75, -2.6, -1]]) {
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = face > 0 ? 0 : Math.PI; scene.add(g);
      const PC = (o, x, y, z, tt) => { o.position.set(x, y, z); part(o, 2, tt, { grp: g }); };
      const star = new THREE.Group();                                                     // 6갈래 별 모양 하판
      star.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 12), DK));
      for (let i = 0; i < 6; i++) { const arm = mesh(0.28, 0.035, 0.05, DK); const a = i / 6 * Math.PI * 2; arm.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14); arm.rotation.y = -a; star.add(arm); }
      PC(star, 0, 0.09, 0, t);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, w = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0x22252b, 0.5)); PC(w, Math.cos(a) * 0.27, 0.035, Math.sin(a) * 0.27, t += 0.035); } // 바퀴 6개
      PC(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 10), GR), 0, 0.26, 0, t += 0.06);   // 가운데 기둥
      const seat = new THREE.Group(); const cu = mesh(0.46, 0.08, 0.46, SEAT); seat.add(cu); const bk = mesh(0.05, 0.46, 0.44, SEAT); bk.position.set(-0.22, 0.27, 0); seat.add(bk);
      PC(seat, 0, 0.45, 0, t += 0.07);                                                     // 좌판 + 등받이
      t += 0.1;
    }
  }

  // 4번: 말름 오토만 침대 — ① 철 사각 프레임 + 나무 갈빗살 (바닥에서) → 머리 쪽에 세워 둠
  //   → ② 침대 몸통(머리판·옆판·발판·바닥판) → ③ 갈빗살 프레임을 올려 머리 쪽 경첩에 걸면 발 쪽이 악어 입처럼 들림
  //   → ④ 내려서 닫아 고정 → ⑤ 매트리스·베개·이불
  const BED = {};
  {
    const bx = 2.2, bz = 1.75, BW = 1.4, BL = 2.0; let t = 1.05;
    const slat = new THREE.Group(); slat.position.set(bx, 0.02, bz - BL / 2 + 0.05); scene.add(slat);   // 원점 = 머리 쪽 경첩
    const MT = mat(0x3d4148, 0.35), SL = mat(0xd8b88e, 0.8), FL = 1.9;
    const PB = (w, h, d, m, x, y, z, tt) => { const o = mesh(w, h, d, m); o.position.set(x, y, z); part(o, 3, tt, { grp: slat }); };
    PB(0.04, 0.04, FL, MT, -BW / 2 + 0.1, 0.02, FL / 2, t); PB(0.04, 0.04, FL, MT, BW / 2 - 0.1, 0.02, FL / 2, t += 0.06);   // 철 프레임 긴 쪽
    PB(BW - 0.16, 0.04, 0.04, MT, 0, 0.02, 0.02, t += 0.06); PB(BW - 0.16, 0.04, 0.04, MT, 0, 0.02, FL - 0.02, t += 0.05);   // 짧은 쪽
    for (let i = 0; i < 6; i++) PB(BW - 0.24, 0.025, 0.1, SL, 0, 0.05, 0.17 + i * 0.31, t += 0.045);                   // 갈빗살
    BED.slat = slat; BED.flat = slat.position.clone(); BED.lean = new THREE.Vector3(bx, 0, bz - BL / 2 - 0.25); BED.hinge = new THREE.Vector3(bx, 0.34, bz - BL / 2 + 0.05);
    BED.tStand = t + 0.12; t = BED.tStand + 0.3;                                                                       // 머리 쪽에 세워 둠
    P(BW, 0.95, 0.06, WD, bx, 0.48, bz - BL / 2 + 0.03, 3, t);                                                          // 머리판
    P(0.05, 0.34, BL, WD, bx - BW / 2 + 0.03, 0.17, bz, 3, t += 0.08); P(0.05, 0.34, BL, WD, bx + BW / 2 - 0.03, 0.17, bz, 3, t += 0.07); // 옆판
    P(BW, 0.34, 0.05, WD, bx, 0.17, bz + BL / 2 - 0.03, 3, t += 0.07);                                                 // 발판
    P(BW - 0.1, 0.02, BL - 0.1, mat(0xcdb393, 0.9), bx, 0.03, bz, 3, t += 0.07);                                        // 수납 바닥판
    BED.tOpen = t + 0.14; BED.tClose = BED.tOpen + 0.6; t = BED.tClose + 0.32;                                          // 올려서 악어 입 → 닫기
    P(BW - 0.08, 0.22, BL - 0.1, mat(0xf4f6f8, 0.9), bx, 0.48, bz + 0.02, 3, t);                                        // 매트리스
    P(0.5, 0.1, 0.32, mat(0xffffff, 0.9), bx - 0.32, 0.64, bz - 0.7, 3, t += 0.1); P(0.5, 0.1, 0.32, mat(0xffffff, 0.9), bx + 0.32, 0.64, bz - 0.7, 3, t += 0.06);
    P(BW - 0.06, 0.04, 1.0, mat(0x8fb3d9, 0.9), bx, 0.61, bz + 0.45, 3, t += 0.1);                                      // 이불
  }

  // ---------- 꾸러기 세 명: 각자 박스를 들고 들어와 자기 자리에서만 일함 ----------
  // 산타 고깔모자 (12월): 빨간 원뿔 + 흰 테두리 + 흰 방울. 머리 위에 살짝 기울여 씌움
  const hatRed = new THREE.MeshStandardMaterial({ color: 0xd62a2a, roughness: .7 }), hatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 });
  // 2026-12-31(한국 시간)까지만 모자를 씀. 2027-01-01부터는 모자 없는 원래 모습 (테스트: ?santa=1 / ?santa=0)
  const SANTA = (() => { const q = new URLSearchParams(location.search).get('santa'); if (q != null) return q === '1';
    return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) <= '2026-12-31'; })();
  const makeHat = (c, onTop) => { const g = new THREE.Group(), r = c.h * c.ar * 0.3; g.visible = SANTA;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.4, 16), hatRed.clone()); cone.position.y = r * 1.2; g.add(cone);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, r * 0.22, 8, 20), hatWhite.clone()); brim.rotation.x = Math.PI / 2; g.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(r * 0.32, 10, 8), hatWhite.clone()); pom.position.set(r * 0.55, r * 2.25, 0); g.add(pom);
    cone.rotation.z = -0.22; g.rotation.y = Math.PI / 4;
    g.traverse(o => { if (o.isMesh) { o.material.transparent = true; if (onTop) { o.material.depthTest = false; o.renderOrder = 11; } } });
    g.setOpacity = k => g.traverse(o => { if (o.isMesh) o.material.opacity = k; });
    return g; };
  const crew = [
    { src: 'img/full-a.webp', h: 1.75, ar: 0.40, box: [-1.4, 1.45], slots: [[-2.55, 1.45], [-1.75, 1.45], [-0.95, 1.45], [-0.15, 1.45]], bin0: [-2.45, 2.45], work: [[-1.95, -0.8], [-1.95, 0.6]],
      in: [[3.6, 3.8, 0], [-1.85, -0.6, 0.95]], photo: { t: 3.72, at: [-1.3, 0.7], aim: [-3.2, 1.2, -0.6] }, exit: 'hammer', wallSpot: [-3.05, 1.65], out: [[-1.3, 0.7, 4.2], [-3.8, 1.65, 4.95]] },
    { src: 'img/full-b.webp', h: 1.42, ar: 0.37, box: [-2.15, -2.45], slots: [[-2.7, -2.5], [-1.85, -2.5], [-1.0, -2.5]], bin0: [-0.05, -2.05], work: [[-2.35, -2.15], [-1.35, -2.15]],
      in: [[3.8, 1.6, 0.1], [-1.55, -2.0, 1.0]], photo: { t: 3.8, at: [-1.2, -2.0], aim: [-2.15, 1.0, -3.3] }, drillWall: { start: 2.5, spot: [-0.25, -2.75], t0: 2.68, dt: 0.1 }, exit: 'rocket', out: [[-1.2, -2.0, 4.28], [-1.2, -2.0, 4.98]] },
    { src: 'img/full-c.webp', h: 1.42, ar: 0.46, box: [1.6, -1.2], slots: [[0.35, -1.45], [1.6, -1.45], [2.85, -1.45]], bin0: [3.15, -2.3], work: [[0.85, -1.85], [2.3, -1.85]],
      in: [[3.8, 0.0, 0.05], [0.9, -1.2, 0.9]], photo: { t: 3.68, at: [1.6, -0.9], aim: [1.6, 0.6, -2.5] }, ball: { rest: [3.15, -0.3] }, out: [[1.6, -0.9, 4.16], [2.5, -0.35, 4.36], [2.05, 0.45, 4.55], [3.0, 1.0, 4.72], [3.95, 1.5, 4.88]] },
    { src: 'img/full-d.webp', h: 1.75, ar: 0.42, box: [0.9, 1.8], slots: [[0.85, 0.95], [0.85, 1.75], [0.85, 2.55]], bin0: [0.25, 3.0], work: [[1.4, 3.1], [2.9, 3.1]],
      in: [[3.9, 3.9, 0.15], [1.7, 3.1, 0.95]], photo: { t: 3.76, at: [3.25, 3.05], aim: [2.2, 0.5, 1.75] }, dropDrill: { t: 2.3, len: 1.25 }, out: [[3.25, 3.05, 4.24], [3.9, 3.9, 4.92]] },
  ];
  const loader = new THREE.TextureLoader();
  
  crew.forEach(c => {
    const boxM = mat(0xc9a06a, 0.95), tapeM = mat(0xe8d3a8, 0.8), binM = mat(0xb88d55, 0.95), fillM = mat(0xf3efe6, 1);
    c.carryMats = [boxM, tapeM, binM, fillM];
    const tx = loader.load(c.src); tx.colorSpace = THREE.SRGBColorSpace;
    c.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); c.s.center.set(0.5, 0); c.s.renderOrder = 10; scene.add(c.s);
    c.hat = makeHat(c, true); scene.add(c.hat);
    const img = new Image(); img.onload = () => { c.ar = img.width / img.height; }; img.src = c.src;
    c.sh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.22, depthWrite: false }));
    c.sh.rotation.x = -Math.PI / 2; c.sh.position.y = 0.012; scene.add(c.sh);
    // 가구 하나에 납작한 택배 박스 3~4개
    // 조립할 때 손에 드는 공구: 망치·드릴을 번갈아
    const onTop = g => g.traverse(o => { if (o.material) o.material.depthTest = false; o.renderOrder = 12; });
    c.hammer = new THREE.Group();
    const hh = mesh(0.05, 0.42, 0.05, mat(0x9b6b3f, 0.8)); hh.position.y = 0.14; c.hammer.add(hh);
    const hd = mesh(0.22, 0.08, 0.08, mat(0x5c626b, 0.35)); hd.position.y = 0.36; c.hammer.add(hd);
    c.drill = new THREE.Group();
    const db = mesh(0.26, 0.11, 0.1, mat(0xf2b705, 0.5)); db.position.set(0.05, 0.22, 0); c.drill.add(db);
    const dg = mesh(0.08, 0.2, 0.09, mat(0x2b2b2b, 0.6)); dg.position.set(-0.02, 0.1, 0); c.drill.add(dg);
    const dt = mesh(0.12, 0.025, 0.025, mat(0xb8bcc2, 0.3)); dt.position.set(0.24, 0.22, 0); c.drill.add(dt);
    const dp = mesh(0.1, 0.05, 0.1, mat(0x2b2b2b, 0.6)); dp.position.set(-0.02, -0.01, 0); c.drill.add(dp);
    onTop(c.hammer); onTop(c.drill); c.hammer.visible = c.drill.visible = false; scene.add(c.hammer, c.drill);
    // 3번 축구공
    if (c.ball) {
      const bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; const bg = bc.getContext('2d');
      bg.fillStyle = '#fff'; bg.fillRect(0, 0, 128, 64); bg.fillStyle = '#1b1b1b';
      for (const [px, py] of [[16, 14], [48, 34], [80, 14], [112, 34], [16, 54], [80, 54], [48, 2], [112, 2]]) { bg.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; bg.lineTo(px + Math.cos(a) * 8, py + Math.sin(a) * 8); } bg.fill(); }
      const btx = new THREE.CanvasTexture(bc); btx.colorSpace = THREE.SRGBColorSpace;
      c.ballM = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), new THREE.MeshStandardMaterial({ map: btx, roughness: 0.5 }));
      c.ballM.castShadow = true; c.ballM.material.depthTest = false; c.ballM.material.transparent = true;
      // 그룹 단위로 그리는 순서가 정해지므로, 들고 있는 박스(그룹 11)보다 나중에 그리도록 공도 그룹(13)에 넣음
      c.ballG = new THREE.Group(); c.ballG.renderOrder = 13; c.ballG.add(c.ballM); scene.add(c.ballG);
      c.ballPrev = null;
    }
    // 사진 찍을 휴대폰
    c.phone = new THREE.Group(); const ph = mesh(0.19, 0.32, 0.03, mat(0x22252b, 0.4)); c.phone.add(ph);
    const scr = mesh(0.16, 0.27, 0.005, new THREE.MeshBasicMaterial({ color: 0x9fd3ff })); scr.position.z = 0.014; c.phone.add(scr);
    c.phone.traverse(o => { if (o.material) { o.material.depthTest = false; } o.renderOrder = 12; });
    c.phone.visible = false; scene.add(c.phone); c.shots = [c.photo.t + 0.14, c.photo.t + 0.32]; c.shot = 0;
    c.boxes = c.slots.map(() => { const g = new THREE.Group(); const b = mesh(0.9, 0.16, 0.42, boxM); g.add(b);
      const tp = mesh(0.92, 0.02, 0.1, tapeM); tp.position.y = 0.085; g.add(tp); g.tape = tp; scene.add(g); return g; });
    // 잔쓰레기·충진재를 모으는 정사각형 상자 (위가 열려 있음)
    c.bin = new THREE.Group(); scene.add(c.bin);
    const S = 0.46, wallT = 0.03;
    for (const [w, h, d, x, y, z] of [[S, 0.03, S, 0, 0.015, 0], [wallT, S, S, -S / 2, S / 2, 0], [wallT, S, S, S / 2, S / 2, 0], [S, S, wallT, 0, S / 2, -S / 2], [S, S, wallT, 0, S / 2, S / 2]]) {
      const m = mesh(w, h, d, binM); m.position.set(x, y, z); c.bin.add(m);
    }
    const fill = mesh(S - 0.06, 0.02, S - 0.06, fillM); c.bin.add(fill); c.binFill = fill;
  });
  parts.forEach((p, i) => { const c = crew[p.crewI]; c.n = (c.n || 0) + 1; p.bi = (c.n - 1) % c.slots.length; });
  crew.forEach(c => { c.perBox = c.slots.map((_, bi) => parts.filter(p => crew[p.crewI] === c && p.bi === bi)); });
  // 잔쓰레기(비닐·스티로폼·종이 충진재): 박스에서 튀어나와 정사각형 상자로 쏙
  const junkM = [mat(0xffffff, 0.6), mat(0xe9e2d2, 1), mat(0xd8c3a0, 1), mat(0xcfe3f0, 0.3)];
  const junk = [];
  crew.forEach((c, ci) => { for (let k = 0; k < 9; k++) {
    const o = mesh(0.07 + (k % 3) * 0.03, 0.04 + (k % 2) * 0.04, 0.06 + ((k + 1) % 3) * 0.03, junkM[(k + ci) % 4]);
    o.visible = false; scene.add(o); junk.push({ o, ci, bi: k % c.slots.length, t: 1.15 + k * 0.27 + ci * 0.06, spin: k * 1.7 });
  } });
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const smooth = k => k * k * (3 - 2 * k);
  const back = k => { const s = 1.6; return 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2); };
  const along = (path, s) => {
    let a = path[0], b = path[1];
    for (let j = 0; j < path.length - 1; j++) { a = path[j]; b = path[j + 1]; if (s <= b[2]) break; }
    const k = path.length > 2 ? clamp01((s - a[2]) / (b[2] - a[2])) : smooth(clamp01((s - a[2]) / (b[2] - a[2])));
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), b[0] - a[0] + (a[1] - b[1])];
  };

  const words = ['뚝!', '딱!', '뚝딱!', '척!', '쾅쾅'];
  const popWord = (v3, word) => {
    const v = v3.clone().project(cam);
    const sp = document.createElement('span'); sp.className = 'bang'; sp.textContent = word; if (FREEZE != null) sp.dataset.born = window.__introT ?? FREEZE;
    sp.style.left = ((v.x + 1) / 2 * W()) + 'px'; sp.style.top = ((1 - v.y) / 2 * H() - 18) + 'px';
    el.appendChild(sp); if (FREEZE == null) setTimeout(() => sp.remove(), 520);
  };
  const pop = (v3, i, snd = true) => {
    if (snd && sfx) sfx.ttukttak();
    const v = v3.clone().project(cam);
    const sp = document.createElement('span'); sp.className = 'bang'; sp.textContent = words[i % words.length]; if (FREEZE != null) sp.dataset.born = window.__introT ?? FREEZE;
    sp.style.left = ((v.x + 1) / 2 * W()) + 'px'; sp.style.top = ((1 - v.y) / 2 * H() - 18) + 'px';
    el.appendChild(sp); if (FREEZE == null) setTimeout(() => sp.remove(), 520);
  };

  // 1번이 망치로 뚫는 벽 구멍 (왼쪽 벽, 옷장 옆)
  const hole = new THREE.Group(); hole.position.set(-3.488, 0.98, 1.65); hole.rotation.y = Math.PI / 2; hole.scale.set(0.001, 0.001, 1); room.add(hole);
  const rim = new THREE.Mesh(new THREE.CircleGeometry(0.5, 9), new THREE.MeshBasicMaterial({ color: 0xcdbfa9 })); rim.scale.set(1.15, 2.1, 1); rim.rotation.z = 0.3; hole.add(rim);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(0.5, 11), new THREE.MeshBasicMaterial({ color: 0x17120e })); dark.scale.set(0.95, 1.9, 1); dark.position.z = 0.002; hole.add(dark);
  for (let k = 0; k < 5; k++) { const cr = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.35 + k * 0.06), new THREE.MeshBasicMaterial({ color: 0x5b4c3e }));
    const a = k * 1.3 + 0.4; cr.position.set(Math.cos(a) * 0.62, Math.sin(a) * 1.15, 0.001); cr.rotation.z = a + Math.PI / 2; hole.add(cr); }
  // 2번이 드릴로 뚫는 벌집 구멍 10개 (뒷벽, 책장 오른쪽 옆)
  const combPos = [[-0.8, 1.78], [-0.54, 1.82], [-0.28, 1.76], [-0.02, 1.8], [-0.7, 1.5], [-0.44, 1.54], [-0.18, 1.48], [0.08, 1.52], [-0.58, 1.22], [-0.32, 1.26]];
  const comb = combPos.map(([hx, hy], k) => {
    const g = new THREE.Group(); g.position.set(hx + (k % 2) * 0.015, hy, -3.488);
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.105, 7), new THREE.MeshBasicMaterial({ color: 0xd9ccb6 })); r.rotation.z = k; g.add(r);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0x2a211a })); d.position.z = 0.002; g.add(d);
    g.visible = false; room.add(g); return g;
  });
  // 4번이 드릴을 떨어뜨려 찍힌 동그란 바닥 자국 → 나중에 메우고 마감 페인트로 칠함(살짝 티 나게)
  const dent = new THREE.Group(); dent.visible = false; scene.add(dent);
  const dm = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false });
  const flat = (geo, col, y, ro) => { const m = new THREE.Mesh(geo, dm(col)); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = ro; return m; };
  dent.add(flat(new THREE.CircleGeometry(0.11, 28), 0x5a3a22, 0, 1));
  dent.add(flat(new THREE.RingGeometry(0.095, 0.11, 28), 0x3e2716, 0.001, 1));
  dent.add(flat(new THREE.CircleGeometry(0.055, 24), 0x2e1e12, 0.002, 1));
  [0.5, 2.1, 3.6, 5.2].forEach((ang, k) => { const L = 0.04 + (k % 2) * 0.025, cr = flat(new THREE.PlaneGeometry(L, 0.012), 0x3a2616, 0.002, 1);
    cr.rotation.z = ang; cr.position.x = Math.cos(ang) * (0.11 + L / 2); cr.position.z = -Math.sin(ang) * (0.11 + L / 2); dent.add(cr); });
  // 메운 자리: 바닥보다 살짝 밝은 마감 페인트 + 살짝 진한 테두리 (감쪽같진 않게)
  const patch = new THREE.Group(); patch.scale.setScalar(0.001); dent.add(patch);
  patch.add(flat(new THREE.CircleGeometry(0.15, 32), 0xa9804f, 0.004, 2));
  patch.add(flat(new THREE.CircleGeometry(0.135, 32), 0xdcb98c, 0.005, 2));
  patch.add(flat(new THREE.CircleGeometry(0.06, 20), 0xe6c89f, 0.006, 2));
  // 4번이 쥐는 붓 (손잡이 + 털 + 페인트 묻은 끝)
  const brush = new THREE.Group(); brush.visible = false; scene.add(brush);
  { const bm = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false });
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.035), bm(0x8a5a34)); h.position.y = 0.17; brush.add(h);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.05), bm(0xb8bcc2)); f.position.y = 0.04; brush.add(f);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.045), bm(0xdcb98c)); t.position.y = 0.0; brush.add(t);
    brush.scale.setScalar(1.5); brush.traverse(o => { o.renderOrder = 12; }); }
  // 벌집을 다 뚫고 나면 그 위에 거울을 걸어 싹 가린다
  const mirror = new THREE.Group(); mirror.position.set(-0.36, 1.52, -3.47); mirror.visible = false; room.add(mirror);
  { const fr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.04), new THREE.MeshBasicMaterial({ color: 0x8a5a34 })); mirror.add(fr);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.88), new THREE.MeshBasicMaterial({ color: 0xbfd9e3 })); gl.position.z = 0.004; mirror.add(gl);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xe3f0f4 })); sky.position.set(0, 0.29, 0.006); mirror.add(sky);
    [[-0.22, 0.12], [0.02, 0.06]].forEach(([dx, w]) => { const h = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
      h.position.set(dx, 0, 0.008); h.rotation.z = -0.6; h.scale.y = 0.95; mirror.add(h); });
    mirror.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.38, 0.5, 0.001), new THREE.Vector3(0, 0.78, 0.001), new THREE.Vector3(0.38, 0.5, 0.001)]), new THREE.LineBasicMaterial({ color: 0x3a2c22 })));
    const nail = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), new THREE.MeshBasicMaterial({ color: 0x55504a })); nail.position.set(0, 0.78, 0.002); mirror.add(nail);
    // 유리 반짝 띠가 한 번 쓱 지나감
    mirror.userData.glint = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    mirror.userData.glint.rotation.z = -0.6; mirror.userData.glint.position.z = 0.01; mirror.add(mirror.userData.glint); }
  const dust = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf1e9dc, transparent: true, opacity: 0 })); m.visible = false; scene.add(m); return m; });
  // 2번 로켓: 발밑 불꽃 + 연기
  const fireM = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95, depthTest: false });
  const fireM2 = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, depthTest: false });
  const fire = new THREE.Group(); const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.6, 12), fireM); f1.rotation.x = Math.PI; f1.position.y = -0.3; fire.add(f1);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 10), fireM2); f2.rotation.x = Math.PI; f2.position.y = -0.18; fire.add(f2);
  fire.traverse(o => { o.renderOrder = 9; }); fire.visible = false; scene.add(fire);
  const smoke = Array.from({ length: 6 }, (_, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf2f0ec, transparent: true, opacity: 0 }));
    m.visible = false; scene.add(m); return { m, k }; });

  // 찰칵: 가구 쪽에 하얀 플래시 + '찰칵!' 글자
  const flash = c => {
    if (sfx) sfx.click();
    const v = new THREE.Vector3(...c.photo.aim).project(cam);
    const fx = (v.x + 1) / 2 * W(), fy = (1 - v.y) / 2 * H();
    const f = document.createElement('i'); f.className = 'flash'; if (FREEZE != null) f.dataset.born = window.__introT ?? FREEZE; f.style.left = fx + 'px'; f.style.top = fy + 'px'; el.appendChild(f);
    const t = document.createElement('span'); t.className = 'bang snap'; if (FREEZE != null) t.dataset.born = window.__introT ?? FREEZE; t.textContent = '찰칵!'; t.style.left = fx + 'px'; t.style.top = (fy - 34) + 'px'; el.appendChild(t);
    if (FREEZE == null) setTimeout(() => { f.remove(); t.remove(); }, 450);
  };
  if (FREEZE != null) window.__crew = crew; // 영상·점검용

  // ---------- 앞부분 약 6.4초: 집 밖 ----------
  // 앞차(A)가 자리보다 앞까지 갔다가 후진하며 집 앞 간판을 쾅! → 간판이 휘어짐 → 다시 앞으로 가서 제자리 주차. 뒤차(B)도 와서 섬.
  // 셔츠 입은 1번이 간판 앞에서 '어?!' 하고 휴대폰으로 찰칵찰칵, 2·3·4번도 구경하러 모여듦
  // → 사진 찍는 걸 보고 각자 자기 차 짐칸으로 가서 짐을 들고 다 같이 현관으로, 1번은 맨 뒤에서 헐레벌떡 → 문으로 확대되며 방 안 장면
  const PRE = 7.4;
  const EX = (() => {
    const sc = new THREE.Scene(), ec = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    sc.add(new THREE.HemisphereLight(0xfff8ee, 0x9a8a78, 1.5));
    const sn = new THREE.DirectionalLight(0xffffff, 1.6); sn.position.set(6, 10, 4); sn.castShadow = true; sn.shadow.mapSize.set(1024, 1024);
    Object.assign(sn.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sn.shadow.bias = -0.0008; sc.add(sn);
    const pt = (w, h, d, m, x, y, z, g = sc) => put(w, h, d, m, x, y, z, g);
    pt(90, .1, 90, mat(0x9cbf7e, 1), 0, -.05, 0); pt(90, .12, 1.2, mat(0xd9d2c6, 1), 0, -.02, 5.6); pt(90, .1, 2.6, mat(0x55585e, .9), 0, -.03, 7.6);
    for (let x = -40; x < 41; x += 2) pt(1, .02, .12, mat(0xf2d64b), x, .03, 7.6);
    pt(1.2, .13, 1.6, mat(0xd9d2c6, 1), .6, -.02, 4.25);   // 현관 길 (집과 인도 사이 마당)
    // 집 외관 (방과 같은 벽색·창문)
    // 집 외관 = 방과 같은 자리·크기(7×7). 그래서 문으로 들어가면 같은 배율의 방 안 장면이 그대로 이어짐
    const Hs = new THREE.Group(); Hs.position.set(-.05, 0, -.05); sc.add(Hs);
    pt(7.1, 3.2, 7.1, wallM, 0, 1.6, 0, Hs);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(.01, 5.4, 1.9, 4, 1), mat(0xb5654a, .8)); roof.rotation.y = Math.PI / 4; roof.position.set(0, 4.15, 0); roof.castShadow = true; Hs.add(roof);
    const doorM = mat(0x7a5236, .7), door = pt(1.1, 2.0, .08, doorM, .65, 1.0, 3.58, Hs); pt(1.4, .1, .5, white, .65, 2.12, 3.75, Hs);
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfe0f2, roughness: .2, emissive: 0x8fc4e0, emissiveIntensity: .35 });
    for (const x of [-2.2, 2.6]) { pt(1.2, 1.0, .06, white, x, 1.8, 3.59, Hs); pt(1.0, .8, .04, glass, x, 1.8, 3.62, Hs); pt(.04, .8, .05, white, x, 1.8, 3.64, Hs); }
    for (const z of [-1.6, 1.6]) { pt(.06, 1.0, 1.2, white, 3.59, 1.8, z, Hs); pt(.04, .8, 1.0, glass, 3.62, 1.8, z, Hs); }
    pt(.5, .6, .5, mat(0xd8cfc2), -.5, .3, 4.0, Hs); { const l = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), mat(0x6f9f62)); l.position.set(-.5, .95, 4.0); l.castShadow = true; Hs.add(l); }
    // 집 앞 간판: 인도 쪽 기둥에서 길 쪽으로 팔을 내밀고 매달린 파란 간판 '꾸러기네'. 앞차가 후진하다 바깥쪽 절반을 들이받아 휘어짐
    const SX = .4, signTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
      g.fillStyle = '#1f4fa8'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#f5c518'; g.lineWidth = 14; g.strokeRect(10, 10, 492, 236);
      g.fillStyle = '#fff'; g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px sans-serif'; g.fillText('꾸러기네', 256, 136);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const poleM = mat(0x55585e, .5), signBack = mat(0x1f4fa8, .6);
    pt(.09, 2.55, .09, poleM, SX, 1.27, 5.95); const arm = new THREE.Group(); arm.position.set(SX, 2.5, 5.95); sc.add(arm);
    pt(.06, .06, 1.2, poleM, 0, 0, .58, arm);
    const half = (u0, z0, w) => { const tx = signTex.clone(); tx.needsUpdate = true; tx.repeat.set(.5, 1); tx.offset.set(u0, 0);
      const fm = new THREE.MeshStandardMaterial({ map: tx, roughness: .55 }); return put(.05, .72, w, [fm, signBack, signBack, signBack, signBack, signBack], 0, 0, 0); };
    const sIn = new THREE.Group(); sIn.position.set(0, -.12, .25); arm.add(sIn);                 // 안쪽 절반 (기둥 쪽), 윗변이 팔에 매달림
    const pIn = half(.5, 0, .45); pIn.position.set(0, -.42, .225); sIn.add(pIn);
    const sOut = new THREE.Group(); sOut.position.set(0, 0, .45); sIn.add(sOut);                 // 바깥 절반 (길 쪽) — 차에 받혀 꺾이는 부분
    const pOut = half(0, 0, .45); pOut.position.set(0, -.42, .225); sOut.add(pOut);
    for (const z of [.05, .85]) pt(.02, .14, .02, poleM, 0, -.06, z, sIn);
    // 1톤 트럭: 흰 운전석, 짐칸 앞 흰색·뒤 노란색, 파란 곡선 띠, 옆면에 'IKEA'
    const dk = mat(0x3a3d44, .6), wt = mat(0xf4f4f0, .55), yl = mat(0xf5c518, .6), gray = mat(0x9aa0a8, .5);
    const liv = (() => { const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d');
      g.fillStyle = '#f5c518'; g.fillRect(0, 0, 768, 384); g.fillStyle = '#f4f4f0'; g.fillRect(518, 0, 250, 384);
      g.strokeStyle = '#1f4fa8'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 300); g.bezierCurveTo(120, 250, 160, 360, 230, 300); g.bezierCurveTo(320, 230, 420, 330, 520, 300); g.bezierCurveTo(600, 280, 640, 200, 560, 150); g.bezierCurveTo(500, 110, 450, 170, 520, 210); g.bezierCurveTo(600, 250, 700, 180, 740, 280); g.stroke();
      g.fillStyle = '#1f4fa8'; g.font = 'bold 96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('IKEA', 260, 110);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .6 }); })();
    const truck = () => { const T = new THREE.Group(); sc.add(T);
      pt(2.9, 1.55, 1.5, [yl, wt, wt, wt, liv, liv], -.45, 1.32, 0, T); pt(.04, 1.5, 1.45, gray, -1.92, 1.32, 0, T);
      // 운전석: 길 쪽 옆면은 문 자리만 비워 두고(문이 열리면 안쪽 의자·핸들이 보임) 나머지는 벽으로
      pt(1.1, 1.15, .7, wt, 1.55, .95, -.375, T); pt(1.1, .12, 1.45, wt, 1.55, 1.465, 0, T); pt(1.1, .1, 1.45, wt, 1.55, .425, 0, T);
      pt(.08, 1.15, 1.45, wt, 2.06, .95, 0, T); pt(.08, 1.15, 1.45, wt, 1.04, .95, 0, T); pt(.06, .55, 1.2, glass, 2.1, 1.2, 0, T);
      const seatM = mat(0x2f3440, .8); pt(.45, .12, .52, seatM, 1.42, .72, .3, T); pt(.1, .55, .52, seatM, 1.18, 1.0, .3, T); pt(.14, .28, 1.3, dk, 1.94, .98, 0, T);
      { const wheel = new THREE.Mesh(new THREE.TorusGeometry(.13, .025, 6, 16), dk); wheel.position.set(1.78, 1.08, .3); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = -.5; T.add(wheel); }
      pt(.25, .2, 1.5, dk, 2.12, .42, 0, T); pt(2.9, .12, 1.3, dk, -.45, .5, 0, T);
      const wh = []; for (const [wx, wz] of [[-1.3, .7], [-1.3, -.7], [1.6, .7], [1.6, -.7]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .22, 12), dk); w.rotation.x = Math.PI / 2; w.position.set(wx, .3, wz); w.castShadow = true; T.add(w); wh.push(w); }
      const back = new THREE.Group(); back.position.set(-1.95, 0, .72); T.add(back); pt(.05, 1.5, .72, yl, 0, 1.32, -.36, back);   // 뒷문(오른쪽 짝)
      // 운전석 문 = 아랫판 + 옆창문(테두리·유리)이 한 몸으로 같이 열림 (앞쪽 경첩)
      const cabD = new THREE.Group(); cabD.position.set(2.04, 0, .745); T.add(cabD);
      pt(.98, .58, .04, wt, -.5, .765, 0, cabD); pt(.98, .06, .04, wt, -.5, 1.44, 0, cabD); pt(.06, .38, .04, wt, -.96, 1.25, 0, cabD); pt(.06, .38, .04, wt, -.04, 1.25, 0, cabD);
      pt(.86, .34, .02, glass, -.5, 1.25, 0, cabD); pt(.14, .03, .03, dk, -.85, .95, .03, cabD);
      return { T, wh, back, cabD }; };
    const A = truck(), B = truck();
    // 트럭 자리: A(앞차) 3.95에 주차(짐칸 뒤 끝 2.0), B(뒤차) -3.7(앞 끝 -1.6). 둘 사이를 넓게 띄워 간판(x=0.4)과 모인 사람들이 보이게
    const AX = [[0, -14], [.9, 6.2, 'out'], [1.05, 6.2], [1.45, 2.4, 'in'], [1.6, 2.62, 'out'], [1.85, 2.62], [2.3, 3.95, 'io']];   // [시각, x, 움직임]
    const HIT = 1.45, L = { a: { z: 7.6, park: 2.3 }, b: { x0: -20, x1: -3.7, z: 7.6, t0: .35, t1: 1.5 } };
    const ease = { out: q => 1 - Math.pow(1 - q, 3), in: q => q * q, io: q => q * q * (3 - 2 * q) };
    const aX = t => { for (let k = 1; k < AX.length; k++) if (t <= AX[k][0]) { const [t0, x0] = AX[k - 1], [t1, x1, e] = AX[k], q = clamp01((t - t0) / (t1 - t0)); return x0 + (x1 - x0) * (e ? ease[e](q) : q); } return AX[AX.length - 1][1]; };
    // 내리는 사람: 차 A → 1·2번, 차 B → 3·4번. 가구 박스(1~3개) 또는 잔짐박스(정사각형)를 들고 현관으로
    const binM2 = mat(0xb88d55, .95), boxM2 = mat(0xc9a06a, .95), tapeM2 = mat(0xe8d3a8, .8);
    // 걷는 길: [x, z, {v:속도, until:이 시각까지 그 자리, hold:초, carry:여기서 짐 듦, say, photo}]
    const W5 = 5.5, RUN = 10;
    const who = [
      { src: 'img/full-a.webp', h: 1.75, ar: .40, car: 'a', boxes: 2, t0: 2.38, path: [[5.45, 8.65], [.9, 8.75, { v: 6.5 }], [.75, 7.5, { v: 6.5, until: 4.55, say: [3.35, '어?!'] }],
        [1.62, 7.75, { v: 6, carry: 1, enter: .5, until: 6.1 }], [1.2, 6.2, { v: RUN }], [1.0, 5.2, { v: RUN }], [.6, 3.3, { v: RUN }]] },
      { src: 'img/full-b.webp', h: 1.42, ar: .37, car: 'a', bin: 1, t0: 2.5, path: [[5.75, 8.65], [1.45, 9.1, { v: W5 }], [1.35, 8.85, { v: W5, until: 4.1, say: [3.75, '오~'] }],
        [1.62, 7.3, { v: 8, carry: 1, enter: .5 }], [1.3, 5.2, { v: 8, until: 5.95 }], [.62, 3.3, { v: 8 }]] },
      { src: 'img/full-c.webp', h: 1.42, ar: .46, car: 'b', boxes: 1, t0: 2.75, path: [[-2.2, 8.65], [-.85, 8.7, { v: W5 }], [-.95, 7.25, { v: W5, until: 4.0, say: [3.62, '뭐야~'] }],
        [-.6, 8.8, { v: RUN }], [-6.05, 8.8, { v: RUN }], [-6.0, 7.35, { v: RUN, carry: 1, enter: .45 }], [-6.05, 6.45, { v: RUN }], [-.4, 6.4, { v: RUN }], [.1, 5.05, { v: RUN }], [.55, 3.3, { v: 8 }]] },
      { src: 'img/full-d.webp', h: 1.75, ar: .42, car: 'b', boxes: 1, bin: 1, t0: 2.85, path: [[-1.95, 8.65], [-.55, 9.0, { v: W5 }], [-.45, 8.7, { v: W5, until: 4.05 }],
        [-.5, 9.05, { v: RUN }], [-6.1, 9.05, { v: RUN }], [-6.0, 7.9, { v: RUN, carry: 1, enter: .45 }], [-6.4, 6.45, { v: RUN }], [-.55, 6.35, { v: RUN }], [-.1, 4.9, { v: RUN }], [.5, 3.3, { v: 8 }]] }];
    // 길 → 시각표 [{t,x,z,carry}]
    who.forEach(w => { let t = w.t0, carry = false; const ks = []; w.path.forEach((p, i) => { const o = p[2] || {};
        if (i) { const q = w.path[i - 1]; t += Math.hypot(p[0] - q[0], p[1] - q[1]) / (o.v || W5); }
        ks.push({ t, x: p[0], z: p[1], carry }); if (o.carry) carry = true;
        if (o.enter) { t += o.enter; ks.push({ t, x: p[0], z: p[1], carry, enter: o.enter }); }   // 짐칸 안에 들어가 짐을 빼 나옴
        const t2 = o.until ? Math.max(t, o.until) : t + (o.hold || 0); if (t2 > t) { t = t2; ks.push({ t, x: p[0], z: p[1], carry }); }
        if (o.say) (w.says || (w.says = [])).push(o.say); });
      w.ks = ks; w.tEnd = t; });
    const ld = new THREE.TextureLoader();
    who.forEach(w => { const tx = ld.load(w.src); tx.colorSpace = THREE.SRGBColorSpace;
      w.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, alphaTest: .5 })); w.s.center.set(.5, 0);   w.s.scale.set(w.h * w.ar, w.h, 1); w.s.visible = false; sc.add(w.s);
      w.hat = makeHat(w, false); w.hat.visible = false; sc.add(w.hat);
      w.g = new THREE.Group(); w.g.visible = false; sc.add(w.g); let y = w.h * .42;
      for (let k = 0; k < (w.boxes || 0); k++, y += .34) { pt(.55, .32, .42, boxM2, .12, y + .16, .25, w.g); pt(.56, .04, .1, tapeM2, .12, y + .33, .25, w.g); }
      if (w.bin) { pt(.46, .46, .46, binM2, .12, y + .23, .25, w.g); pt(.48, .04, .48, mat(0x9a7444, .9), .12, y + .47, .25, w.g); }
      w.g.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });   // 사람마다 따로 (앞/뒤 그리기 전환용)
      });
    const phone = new THREE.Group(); pt(.17, .28, .03, mat(0x22252b, .4), 0, 0, 0, phone); pt(.14, .23, .01, glass, 0, 0, .018, phone); phone.visible = false; sc.add(phone);
    const PH = [3.62, 4.48], SNAPS = [3.88, 4.24];                  // 1번이 휴대폰을 드는 시간, 찰칵 시각
    if (FREEZE != null) window.__who = who;
    const scr = v3 => { const v = v3.clone().project(ec); return [(v.x + 1) / 2 * W(), (1 - v.y) / 2 * H()]; };
    const mark = (cls, txt, v3, dy = 0) => { const [x, y] = scr(v3), sp = document.createElement(txt ? 'span' : 'i'); sp.className = cls; if (txt) sp.textContent = txt;
      if (FREEZE != null) sp.dataset.born = window.__introT ?? FREEZE; sp.style.left = x + 'px'; sp.style.top = (y + dy) + 'px'; el.appendChild(sp); if (FREEZE == null) setTimeout(() => sp.remove(), 700); };
    const fired = new Set(), once = (k, t, at, fn) => { if (t >= at && !fired.has(k)) { fired.add(k); if (FREEZE == null || t - at < .06) fn(); } };
    const fade = document.createElement('i'); fade.style.cssText = 'position:absolute;inset:0;background:#1b1d22;opacity:0;pointer-events:none;z-index:1'; el.appendChild(fade);
    let said = 0;
    return { draw(t) {
      // 방 안 카메라와 같은 배율(같은 left/right/top/bottom). 처음엔 길 쪽으로 옮겨 보다가, 들어갈 때 방 안 시점으로 돌아옴
      // 집 밖에선 간판·트럭 쪽으로 옮겨 조금 확대해서 보다가, 들어갈 때 방 안 시점(같은 배율)으로 돌아옴
      // 카메라: 트럭 오는 동안은 넓게 → 쾅 뒤 간판 앞에 모이면 확대 → 짐 꺼내러 흩어지면 다시 넓게 → 문으로 들어가며 방 안 시점(같은 배율)
      const CK = [[0, .3, 6.2, .95], [1.75, .3, 6.2, .95], [2.9, .5, 5.5, .6], [4.05, .5, 5.5, .6], [4.6, -.9, 6.2, .86], [PRE - .85, -.9, 6.2, .86], [PRE - .1, 0, 0, 1]];
      let ci = 1; while (ci < CK.length - 1 && t > CK[ci][0]) ci++;
      const c0 = CK[ci - 1], c1 = CK[ci], cq = smooth(clamp01((t - c0[0]) / (c1[0] - c0[0]))), sh = new THREE.Vector3(c0[1] + (c1[1] - c0[1]) * cq, 0, c0[2] + (c1[2] - c0[2]) * cq), zm = c0[3] + (c1[3] - c0[3]) * cq;
      ec.position.copy(cam.position).add(sh); ec.quaternion.copy(cam.quaternion);
      const sk = t > HIT && t < HIT + .32 ? (1 - (t - HIT) / .32) * .12 : 0; if (sk) ec.position.add(new THREE.Vector3(Math.sin(t * 90) * sk, Math.cos(t * 70) * sk * .6, 0));   // 쾅! 화면 흔들
      Object.assign(ec, { left: cam.left * zm, right: cam.right * zm, top: cam.top * zm, bottom: cam.bottom * zm }); ec.updateProjectionMatrix();
      // A: 지나쳤다가 후진 → 쾅 → 살짝 튕겨 나감 → 제자리로. B: 뒤에서 와서 섬
      const ax = aX(t); A.T.position.set(ax, 0, L.a.z); A.wh.forEach(w => w.rotation.y = ax * 3);
      { const c = L.b, u = clamp01((t - c.t0) / (c.t1 - c.t0)), bx = c.x0 + (c.x1 - c.x0) * ease.out(u); B.T.position.set(bx, 0, c.z); B.wh.forEach(w => w.rotation.y = bx * 3); }
      for (const [Tk, tp] of [[A, L.a.park], [B, L.b.t1]]) { Tk.back.rotation.y = clamp01((t - 4.1) / .25) * 1.9; /* 짐칸 문은 구경 끝나고 짐 꺼낼 때 엶 */ Tk.cabD.rotation.y = smooth(clamp01((t - tp) / .15)) * 1.1 * (1 - clamp01((t - tp - .5) / .2)); }
      // 간판: 받히기 전엔 반듯, 받히면 바깥 절반이 꺾이고 전체가 흔들리다 휜 채로 멈춤
      const hb = t - HIT; if (hb > 0) { const wob = Math.exp(-hb * 5) * Math.cos(hb * 26);
        // 카메라 쪽에서 보이게: 간판이 기울고(x축) 바깥 절반은 더 꺾이고(x·y축), 팔도 처짐
        const g = 1 - Math.exp(-hb * 16); sIn.rotation.x = .42 * g + wob * .25; sIn.rotation.z = .3 * g + wob * .15; sOut.rotation.x = .55 * g; sOut.rotation.y = -.6 * g; arm.rotation.x = .12 * g; }
      once('hit', t, HIT, () => { if (sfx) { sfx.bang(); sfx.thud(); } mark('bang', '쾅!', new THREE.Vector3(SX + .2, 2.3, 6.9), -10); });
      once('bpark', t, L.b.t1, () => { if (sfx) sfx.tok(.8); });
      once('apark', t, L.a.park, () => { if (sfx) sfx.tok(.8); });
      const bump = { a: 0, b: 0 };
      who.forEach(w => { const ks = w.ks, c = L[w.car];
        if (t < ks[0].t || t > w.tEnd) { w.s.visible = w.g.visible = w.hat.visible = false; return; }
        let k = 1; while (k < ks.length - 1 && t > ks[k].t) k++;
        const a = ks[k - 1], b = ks[k], q = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 1, moving = (a.x !== b.x || a.z !== b.z);
        let x = a.x + (b.x - a.x) * q; const z = a.z + (b.z - a.z) * q;
        if (b.enter && t >= a.t && t <= b.t) { const ins = Math.sin(Math.PI * q); x += .6 * ins; bump[w.car] = Math.max(bump[w.car], Math.abs(Math.sin(q * Math.PI * 5)) * ins); }   /* 짐칸에 쑥 들어갔다 나옴, 그동안 차가 들썩 */
        const rear = (w.car === 'a' ? A : B).T.position.x - 1.95, atTrunk = t > 4 && Math.abs(x - rear) < 1.4;
        const bob = moving ? Math.abs(Math.sin(t * 15 + w.h * 3)) * .05 : 0; w.s.position.set(x, bob, z); w.g.position.set(x, bob, z);
        // 세워 둔 그림은 발 위치 깊이로만 비교돼서, 차 앞(길 쪽)에 있어도 얼굴이 트럭 윗부분에 가려짐 → 차 앞에선 항상 위에, 차 뒤(집 쪽)에선 가려지게
        const front = z > c.z && !atTrunk; /* 짐칸 근처에선 깊이 그대로 → 열린 짐칸 문·차에 가려짐 */ if (w.front !== front) { w.front = front; const set = o => { if (o.material) { o.material.depthTest = !front; o.material.needsUpdate = true; } o.renderOrder = front ? 10 : 0; };
          set(w.s); w.hat.traverse(set); w.g.traverse(set); }
        w.s.visible = true; w.hat.visible = SANTA; w.hat.position.set(x, bob + w.h * 1.01, z); w.g.visible = b.carry && (a.carry || q > .5);
        (w.says || []).forEach(([at, word], n) => once(w.src + n, t, at, () => { mark('bang', word, new THREE.Vector3(x, w.h + .35, z)); if (sfx && word === '어?!') sfx.ding(); }));
        if (w === who[0]) { phone.visible = t > PH[0] && t < PH[1]; if (phone.visible) { phone.position.set(x - .05, w.h * .78, z + .45); phone.rotation.set(-.2, .7, 0); }
          SNAPS.forEach((at, n) => once('snap' + n, t, at, () => { if (sfx) sfx.click(); const v = new THREE.Vector3(x - .05, w.h * .78, z + .45); mark('flash', '', v); mark('bang snap', '찰칵!', v, -34); })); } });
      A.T.position.y = bump.a * .045; A.T.rotation.z = -bump.a * .012; B.T.position.y = bump.b * .045; B.T.rotation.z = -bump.b * .012;
      fade.style.opacity = clamp01((t - (PRE - .2)) / .2);
      renderer.render(sc, ec);
    }, end() { fade.style.transition = 'opacity .35s'; fade.style.opacity = 0; setTimeout(() => fade.remove(), 400); } };
  })();
  const t0 = performance.now(); let popped = 0; let exDone = false;
  el.classList.add('live');
  (function frame(now) {
    if (!el.isConnected) { renderer.dispose(); if (sfx) sfx.close(); return; }
    const S = FREEZE != null ? (window.__introT ?? FREEZE) : (now - t0) / 1000;
    if (S < PRE) { EX.draw(S); requestAnimationFrame(frame); return; }
    if (!exDone) { exDone = true; EX.end(); }
    const s = S - PRE;
    room.position.y = s < 0.3 ? -0.4 * (1 - s / 0.3) : 0;

    crew.forEach((c, i) => {
      let x, z, dir = 0, moving = false, carry = null;
      if (s < c.in[1][2]) { [x, z, dir] = along(c.in, s); moving = s > c.in[0][2]; carry = 'full'; }
      else if (c.drillWall && s >= c.drillWall.start && s < c.photo.t) { // 책장 옆 벽에 드르륵 드르륵
        const D = c.drillWall, k = smooth(clamp01((s - D.start) / 0.15));
        const p = (D.start - c.in[1][2]) * 1.1 + i * 0.7, kk = (Math.sin(p * Math.PI) + 1) / 2;
        x = lerp(lerp(c.work[0][0], c.work[1][0], kk), D.spot[0], k); z = lerp(lerp(c.work[0][1], c.work[1][1], kk), D.spot[1], k);
        dir = 1; moving = k < 1; c.drilling = s >= D.t0;
      }
      else if (c.dropDrill && c.dropDrill.from && s >= c.dropDrill.t && s < c.dropDrill.t + c.dropDrill.len) { // 앗! 드릴 떨어뜨림 — 멈칫
        x = c.dropDrill.from[3]; z = c.dropDrill.from[4]; dir = 0;
      }
      else if (s < c.photo.t) { // 자기 자리 안에서만 왔다갔다
        const p = (s - c.in[1][2]) * 1.1 + i * 0.7, k = (Math.sin(p * Math.PI) + 1) / 2;
        x = lerp(c.work[0][0], c.work[1][0], k); z = lerp(c.work[0][1], c.work[1][1], k);
        dir = Math.cos(p * Math.PI) * ((c.work[1][0] - c.work[0][0]) + (c.work[0][1] - c.work[1][1])); moving = true;
      } else if (s < c.out[0][2]) { // 완성한 가구 앞에서 찰칵찰칵 사진
        const k = smooth(clamp01((s - c.photo.t) / 0.12)), p = (c.photo.t - c.in[1][2]) * 1.1 + i * 0.7, kk = (Math.sin(p * Math.PI) + 1) / 2;
        let wx = lerp(c.work[0][0], c.work[1][0], kk), wz = lerp(c.work[0][1], c.work[1][1], kk);
        if (c.drillWall) [wx, wz] = c.drillWall.spot;
        x = lerp(wx, c.photo.at[0], k); z = lerp(wz, c.photo.at[1], k);
        const a2 = c.photo.aim; dir = (a2[0] - x) + (z - a2[2]); moving = k < 1;
      } else if (c.exit === 'hammer' && s < c.out[c.out.length - 1][2]) {
        // ① 옷장 옆 벽으로 → ② 망치로 쾅쾅쾅 → ③ 뚫린 구멍으로 쏙
        const t1 = c.out[0][2], [hx0, hz0] = c.wallSpot; carry = 'flat';
        if (s < t1 + 0.15) { const k = smooth(clamp01((s - t1) / 0.15)); x = lerp(c.photo.at[0], hx0, k); z = lerp(c.photo.at[1], hz0, k); dir = -1; moving = true; }
        else if (s < t1 + 0.47) { x = hx0; z = hz0; dir = -1; c.bash = true; }
        else { const k = clamp01((s - t1 - 0.47) / 0.28); x = lerp(hx0, -3.85, k); z = hz0; dir = -1; moving = true; c.s.material.opacity = 1 - smooth(clamp01((x + 3.35) / 0.4)); }
      } else if (c.exit === 'rocket' && s < c.out[c.out.length - 1][2]) {
        // 부르르 떨다가 발밑 불꽃 뿜으며 하늘로 슝
        const t1 = c.out[0][2]; carry = 'flat'; x = c.photo.at[0]; z = c.photo.at[1];
        const dt = s - t1 - 0.12; c.lift = dt > 0 ? 22 * dt * dt + dt * 1.5 : 0;
        if (dt > 0 && !c.whooshed) { c.whooshed = true; if (sfx) sfx.whoosh(); }
        if (dt <= 0) x += Math.sin(s * 90) * 0.03;
      } else if (s < c.out[c.out.length - 1][2]) { [x, z, dir] = along(c.out, s); moving = true; carry = 'flat'; }
      else { const L = c.out[c.out.length - 1]; [x, z] = [L[0], L[1]]; }
      const gone = s >= c.out[c.out.length - 1][2] - 0.02;
      c.s.visible = c.sh.visible = !gone;
      if (!(c.exit === 'hammer' && s >= c.out[0][2] + 0.47)) c.s.material.opacity = 1;
      const lift = c.exit === 'rocket' && s >= c.out[0][2] ? (c.lift || 0) : 0;
      c.s.position.set(x, (moving ? Math.abs(Math.sin(s * 15 + i)) * 0.12 : 0) + lift, z);
      c.hat.position.set(x - c.h * c.ar * 0.02, c.s.position.y + c.h * 1.01, z); c.hat.visible = SANTA && c.s.visible; c.hat.setOpacity(c.s.material.opacity);
      if (c.ballM) { // 들어올 때·나갈 때는 발 앞에서 톡톡 드리블, 조립하는 동안엔 옆에 놓아 둠
        const dribbling = (s < c.in[1][2] && s > c.in[0][2]) || (s >= c.out[0][2] && !gone);
        let bx, bz, by = 0.16;
        if (dribbling) { const [, , d] = s < c.in[1][2] ? along(c.in, s + 0.08) : along(c.out, s + 0.08);
          const [nx, nz] = s < c.in[1][2] ? along(c.in, s + 0.12) : along(c.out, s + 0.12);
          const vx = nx - x, vz = nz - z, L = Math.hypot(vx, vz) || 1, touch = Math.abs(Math.sin(s * 11));
          bx = x + vx / L * (0.25 + touch * 0.22); bz = z + vz / L * (0.25 + touch * 0.22); by = 0.16 + touch * 0.06; }
        else if (s < c.in[0][2]) { bx = c.in[0][0] + 0.3; bz = c.in[0][1]; }
        else { bx = c.ball.rest[0]; bz = c.ball.rest[1]; }
        c.ballG.visible = !(s >= c.out[c.out.length - 1][2] - 0.02);
        if (c.ballPrev) { const dx = bx - c.ballPrev[0], dz = bz - c.ballPrev[1], dist = Math.hypot(dx, dz);
          if (dist > 1e-4) { const ax = new THREE.Vector3(dz, 0, -dx).normalize(); c.ballM.rotateOnWorldAxis(ax, dist / 0.16); } }
        c.ballPrev = [bx, bz]; c.ballG.position.set(bx, by, bz);
      }
      c.sh.position.set(x, 0.012, z); c.sh.material.opacity = 0.22 * Math.max(0, 1 - lift / 2);
      if (dir > 0.01) c.face = 1; else if (dir < -0.01) c.face = -1;
      const w = c.h * c.ar; c.s.scale.set((c.face || 1) * w, c.h, 1);
      const working = s >= c.in[1][2] + 0.15 && s < c.photo.t && !gone;
      const useDrill = Math.floor((s + i * 0.25) / 0.5) % 2 === 1; // 0.5초마다 망치↔드릴
      const side0 = c.face || 1, hx = x + 0.2 * side0, hz = z - 0.2 * side0, hy = c.h * 0.42 + c.s.position.y;
      const bashing = c.exit === 'hammer' && s >= c.out[0][2] + 0.15 && s < c.out[0][2] + 0.47;
      c.hammer.visible = (working && !useDrill) || bashing; c.drill.visible = working && useDrill && !bashing;
      if (bashing) { c.hammer.position.set(x - 0.22, c.h * 0.5, z); c.hammer.rotation.set(0, 0.785, 0.6 + Math.abs(Math.sin((s - c.out[0][2]) * 30)) * 1.2);
        for (const ht of [0.2, 0.3, 0.4]) { const T = c.out[0][2] + ht; if (s >= T && !(c.hits || (c.hits = {}))[ht]) { c.hits[ht] = 1; if (s - T < 0.1) { pop(new THREE.Vector3(-3.45, 1.1, 1.65), 4, false); if (sfx) sfx.bang(); } } } }
      if (c.hammer.visible && !bashing) { c.hammer.position.set(hx, hy, hz); c.hammer.rotation.set(0, 0.785, side0 * (-0.4 - Math.abs(Math.sin(s * 14 + i)) * 1.0)); } // 쾅쾅 내려치기
      const combing = c.drillWall && s >= c.drillWall.t0 && s < c.photo.t;
      if (combing) { c.hammer.visible = false; c.drill.visible = true;
        const n = Math.min(combPos.length - 1, Math.floor((s - c.drillWall.t0) / c.drillWall.dt)), [cx1, cy1] = combPos[n];
        c.drill.position.set(cx1 - 0.18, cy1 - 0.2, -3.25); c.drill.rotation.set(Math.sin(s * 60) * 0.06, Math.PI / 2, 0.05); }
      else if (c.drill.visible) { c.drill.position.set(hx, hy, hz); c.drill.rotation.set(Math.sin(s * 40) * 0.05, side0 > 0 ? 0.785 : 0.785 + Math.PI, 0); }        // 드르륵 떨림
      if (c.dropDrill) { // 4번: 드릴 툭 → 바닥 찍힘 → 드릴 줍고 → 붓으로 메워 마감 칠
        const D = c.dropDrill, a = s - D.t;
        if (a >= 0 && a < D.len) {
          if (!D.from) D.from = [hx, hy, hz, x, z, side0];
          const [fx, fy, fz] = D.from, sd = D.from[5], dx = fx + 0.4 * sd, dz = fz + 0.4;
          c.hammer.visible = false; c.drill.visible = a < 0.55;
          if (a < 0.55) { const k = clamp01(a / 0.2), b = a > 0.2 ? Math.abs(Math.sin((a - 0.2) * 14)) * 0.12 * Math.max(0, 1 - (a - 0.2) / 0.3) : 0;
            c.drill.position.set(fx + 0.4 * k * sd, lerp(fy, 0.07, k * k) + b, fz + 0.4 * k); c.drill.rotation.set(k * 0.4, 0.785, k * 1.55 * sd); }
          if (a >= 0.2 && !D.hit) { D.hit = true; dent.position.set(dx, 0.016, dz);
            if (FREEZE == null || a - 0.2 < 0.05) { popWord(new THREE.Vector3(dx, 0.3, dz), '쿵!'); popWord(new THREE.Vector3(x, c.h + 0.15, z), '앗!'); }
            if (sfx) sfx.thud(); }
          // 0.7~1.2초: 붓으로 슥슥 메우기
          const r = a - 0.7; brush.visible = r >= 0 && r < 0.5;
          if (brush.visible) { const sw = Math.sin(r * 34); brush.position.set(dx + sw * 0.1, 0.03 + Math.abs(Math.cos(r * 34)) * 0.03, dz - sw * 0.05); brush.rotation.set(0, 0.785, -0.5 + sw * 0.35);
            const st = Math.floor(r / 0.1); if (st !== D.stroke) { D.stroke = st; if (sfx) sfx.brush(); }
            if (r < 0.05 && !D.said1) { D.said1 = 1; if (FREEZE == null || r < 0.05) popWord(new THREE.Vector3(dx, 0.4, dz), '슥슥~'); } }
          if (a >= 1.15 && !D.said2) { D.said2 = 1; if (FREEZE == null || a - 1.15 < 0.05) popWord(new THREE.Vector3(x, c.h + 0.15, z), '감쪽같지?'); }
        } else { brush.visible = false; if (a < 0) { D.from = null; D.hit = false; } }
        dent.visible = a >= 0.2; if (dent.visible) dent.scale.setScalar(Math.min(1.6, 0.6 + (a - 0.2) * 8));
        patch.scale.setScalar(Math.max(0.001, smooth(clamp01((a - 0.72) / 0.38))));
      }
      const shooting = s >= c.photo.t + 0.08 && s < c.out[0][2] - 0.04;
      c.phone.visible = shooting && !gone;
      if (shooting) { const side = c.face || 1; c.phone.position.set(x + 0.18 * side, c.h * 0.62, z - 0.18 * side); c.phone.rotation.set(0, 0.785, 0); }
      while (c.shot < c.shots.length && s >= c.shots[c.shot]) { if (s - c.shots[c.shot] < 0.25) flash(c); c.shot++; }
      const holding = carry != null;
      if (c.holding !== holding) { c.holding = holding;
        // 사람 그림(투명 스프라이트)은 투명 단계에서 그려지므로, 들고 있는 박스도 투명 단계로 옮겨 사람보다 나중에(앞에) 그림
        c.carryMats.forEach(m => { m.depthTest = !holding; m.transparent = holding; m.needsUpdate = true; });
        [...c.boxes, c.bin].forEach(g => g.traverse(o => { o.renderOrder = holding ? 11 : 0; })); }
      // 들고 들어올 땐 박스 3~4개를 쌓아서, 나갈 땐 납작한 박스 더미 + 쓰레기 상자를 들고
      // 들고 다니는 박스는 가슴~얼굴 높이로 번쩍 (얼굴이 가려져도 됨), 항상 사람 앞에 보이게
      const carryY = c.h * 0.42 + c.s.position.y, cx0 = x + 0.3, cz0 = z + 0.3;
      c.boxes.forEach((g, bi) => {
        g.rotation.set(0, 0.785, 0);
        if (carry === 'full') { g.visible = true; g.position.set(cx0, carryY + bi * 0.17, cz0); g.scale.set(1, 1, 1); g.tape.visible = true; }
        else if (carry === 'flat') { g.visible = false; } // 다 깐 박스는 이미 정리됨 — 나갈 땐 애착박스만
        else if (s < c.out[0][2]) {
          // 도착하면 하나씩 바닥 자리로 내려놓기 → 부품이 빠져나갈수록 납작해짐
          const land = clamp01((s - c.in[1][2] - bi * 0.07) / 0.22), [sx, sz] = c.slots[bi];
          const used = c.perBox[bi].filter(p => s > p.t + 0.1).length / Math.max(1, c.perBox[bi].length);
          const hy = lerp(1, 0.18, smooth(used));
          g.visible = true; g.scale.set(1, hy, 1); g.tape.visible = used < 0.08;
          g.position.set(lerp(cx0, sx, smooth(land)), lerp(carryY + bi * 0.17, 0.08 * hy, smooth(land)) + Math.sin(Math.PI * land) * 0.25, lerp(cz0, sz, smooth(land)));
          // 다 비운 박스는 차곡차곡 접혀서 애착박스(정사각형 상자) 속으로 쏙
          const lastT = c.perBox[bi].length ? Math.max(...c.perBox[bi].map(p => p.t)) : c.in[1][2];
          const tuck = clamp01((s - lastT - 0.35) / 0.35);
          if (tuck > 0) { const [tx, tz] = c.bin0, e = smooth(tuck);
            g.position.set(lerp(sx, tx, e), 0.05 + Math.sin(Math.PI * tuck) * 0.7 + e * 0.25, lerp(sz, tz, e));
            g.scale.set(lerp(1, 0.35, e), lerp(hy, 0.12, e), lerp(1, 0.35, e)); g.rotation.set(0, 0.785 + e * 2, 0);
            if (tuck >= 1) g.visible = false; }
        } else g.visible = false;
      });
      const bin = c.bin;
      if (carry === 'flat') { bin.visible = !gone && !(c.exit === 'hammer' && x < -3.25); bin.position.set(cx0, c.h * 0.5 + c.s.position.y, cz0); bin.rotation.set(0, 0.785, 0); bin.scale.setScalar(1.15); } // 애착박스만 얼굴 앞에 번쩍 들고 퇴장
      else if (carry === 'full' || s < c.in[1][2] + 0.15) bin.visible = false;
      else if (s < c.out[0][2]) { bin.visible = true; bin.position.set(c.bin0[0], 0, c.bin0[1]); bin.rotation.set(0, 0.3, 0);
        const pop = clamp01((s - c.in[1][2] - 0.15) / 0.25); bin.scale.setScalar(back(pop) || 0.01); }
      else bin.visible = false;
      const got = junk.filter(j => j.ci === i && s > j.t + 0.4).length;
      c.binFill.position.y = 0.03 + Math.min(0.36, got * 0.04);
    });

    { const B = crew[1], D = B.drillWall;
      comb.forEach((g, k) => { g.visible = s >= D.t0 + k * D.dt + 0.06; });
      { const hn = Math.floor((s - D.t0) / D.dt); if (sfx && hn >= 0 && hn < combPos.length && hn !== D.lastN) { D.lastN = hn; sfx.drill(0.085, 0.9); } }
      const n = Math.floor((s - D.t0) / D.dt), on = s >= D.t0 && s < D.t0 + combPos.length * D.dt;
      dust.forEach((m, j) => { const k = ((s - D.t0) / D.dt - n) + j * 0.25; m.visible = on && k < 1;
        if (m.visible) { const [px, py] = combPos[Math.min(n, combPos.length - 1)]; m.position.set(px + j * 0.03, py - k * 0.25, -3.42 + k * 0.15); m.scale.setScalar(0.5 + k); m.material.opacity = 0.8 * (1 - k); } });
      if (on && n % 3 === 0 && !(D.said || (D.said = {}))[n]) { D.said[n] = 1; if (FREEZE == null || s - (D.t0 + n * D.dt) < 0.05) { const [px, py] = combPos[n]; popWord(new THREE.Vector3(px, py + 0.1, -3.4), '드르륵!'); } } }
    { const D = crew[1].drillWall, m0 = D.t0 + combPos.length * D.dt + 0.02, k = clamp01((s - m0) / 0.14);
      mirror.visible = s >= m0;
      if (mirror.visible) { const e = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 9) : 1; mirror.position.y = 1.52 + 0.5 * (1 - e); mirror.rotation.z = (1 - k) * 0.12;
        const g = mirror.userData.glint, q = clamp01((s - m0 - 0.18) / 0.35); g.position.x = -0.32 + q * 0.64; g.material.opacity = q > 0 && q < 1 ? 0.85 * Math.sin(q * Math.PI) : 0; }
      if (s >= m0 + 0.12 && !D.mir) { D.mir = 1; if (sfx) sfx.chime(); if (FREEZE == null || s - m0 - 0.12 < 0.05) popWord(new THREE.Vector3(-0.36, 2.15, -3.4), '짠~ 거울!'); } }
    { const A = crew[0], t1 = A.out[0][2]; const g = smooth(clamp01((s - t1 - 0.2) / 0.25)); hole.scale.set(Math.max(0.001, g), Math.max(0.001, g), 1); }
    { const B = crew[1], t1 = B.out[0][2], on = s >= t1 + 0.05 && s < B.out[1][2];
      fire.visible = on; if (on) { fire.position.set(B.photo.at[0], (B.lift || 0) + 0.05, B.photo.at[1]); fire.scale.set(1, 0.8 + Math.random() * 0.5, 1); }
      smoke.forEach(sm => { const st = t1 + 0.08 + sm.k * 0.06, k = (s - st) / 0.6;
        if (k <= 0 || k >= 1) { sm.m.visible = false; return; } sm.m.visible = true;
        const a = sm.k * 1.05; sm.m.position.set(B.photo.at[0] + Math.cos(a) * k * 0.7, 0.15 + k * 0.2, B.photo.at[1] + Math.sin(a) * k * 0.7);
        sm.m.scale.setScalar(0.6 + k * 1.6); sm.m.material.opacity = 0.75 * (1 - k); }); }
    // 옷장 몸통: 눕힌 채 조립 → 못질 → 일으켜 세우기 (살짝 넘쳤다가 제자리)
    { const k = clamp01((s - WARD.standT) / WARD.standLen), e = k < 1 ? smooth(k) * 1.06 - 0.06 * Math.sin(k * Math.PI) : 1;
      wardGrp.rotation.z = -Math.PI / 2 * (1 - Math.min(1, e)); wardGrp.updateMatrixWorld();
      if (k > 0 && !WARD.up) { WARD.up = 1; if (FREEZE == null || s - WARD.standT < 0.05) popWord(new THREE.Vector3(-2.2, 1.6, -0.6), '영차!'); if (sfx) sfx.bang(); }
      if (k <= 0) WARD.up = 0;
      WARD.nails.forEach((nl, i) => { nl.n.visible = s >= nl.t;
        if (s >= nl.t && !nl.hit) { nl.hit = 1; if (sfx) sfx.tok(1.1); if (i % 6 === 0 && (FREEZE == null || s - nl.t < 0.05)) popWord(wardGrp.localToWorld(nl.n.position.clone()).add(new THREE.Vector3(0, 0.25, 0)), '탕탕!'); }
        if (s < nl.t) nl.hit = 0; }); }
    // 책상: 뒤집어 조립 → 통째로 뒤집어 세우기
    FLIPS.forEach(f => { const k = clamp01((s - f.t) / f.len); f.inner.rotation.x = Math.PI * (1 - smooth(k)); f.inner.position.y = 0.375 + Math.sin(Math.PI * k) * 0.35; f.outer.updateMatrixWorld();
      if (k > 0 && !f.up) { f.up = 1; if (sfx) sfx.bang(); if (FREEZE == null || s - f.t < 0.05) popWord(new THREE.Vector3(f.outer.position.x, 1.3, f.outer.position.z), '뒤집기!'); }
      if (k <= 0) f.up = 0; });
    // 침대 갈빗살 프레임: 바닥 → 머리 쪽에 세워 둠 → 몸통 위로 올려 악어 입처럼 열림 → 내려 닫기
    { const B = BED, g = B.slat, k1 = clamp01((s - B.tStand) / 0.28), k2 = clamp01((s - B.tOpen) / 0.4), k3 = clamp01((s - B.tClose) / 0.28);
      let rx = 0, pos = B.flat;
      if (k1 > 0) { rx = -1.77 * smooth(k1); pos = tmpP.lerpVectors(B.flat, B.lean, smooth(k1)); }
      if (k2 > 0) { rx = lerp(-1.77, -0.62, smooth(k2)); pos = tmpP.lerpVectors(B.lean, B.hinge, smooth(k2)); }
      if (k3 > 0) { rx = lerp(-0.62, 0, smooth(k3)); pos = B.hinge; }
      g.rotation.x = rx; g.position.copy(pos); if (k2 > 0 && k3 <= 0) g.position.y += Math.sin(Math.PI * k2) * 0.2; g.updateMatrixWorld();
      if (k2 >= 1 && !B.saidOpen) { B.saidOpen = 1; if (FREEZE == null || s - B.tOpen - 0.4 < 0.05) popWord(new THREE.Vector3(2.2, 1.5, 2.2), '악어 입!'); }
      if (k3 >= 1 && !B.saidClose) { B.saidClose = 1; if (sfx) sfx.bang(); if (FREEZE == null || s - B.tClose - 0.28 < 0.05) popWord(new THREE.Vector3(2.2, 0.9, 2.4), '철컥!'); }
      if (s < B.tOpen) B.saidOpen = 0; if (s < B.tClose) B.saidClose = 0; }
    // 책장: 눕힌 채 조립 → 일으켜 세우기
    SHELF.forEach(sh => { const k = clamp01((s - sh.t) / sh.len), e = smooth(k);
      sh.g.quaternion.slerpQuaternions(sh.qLie, QID, e); sh.g.position.lerpVectors(sh.lie, sh.piv, e); sh.g.position.y += Math.sin(Math.PI * k) * 0.25; sh.g.updateMatrixWorld();
      if (k > 0 && !sh.up) { sh.up = 1; if (sfx) sfx.bang(); if (FREEZE == null || s - sh.t < 0.05) popWord(new THREE.Vector3(sh.piv.x + 0.4, 2.2, -3.2), '영차!'); }
      if (k <= 0) sh.up = 0; });
    const tmpV = new THREE.Vector3();
    parts.forEach(p => {
      const k = (s - p.t) / 0.34;
      if (k <= 0) { p.obj.visible = false; return; }
      p.obj.visible = true;
      const c = crew[p.crewI], e = back(clamp01(k)), kk = clamp01(k), [fx, fz] = c.slots[p.bi];
      const to = p.grp ? p.grp.localToWorld(tmpV.copy(p.to)) : p.to; // 눕힌 옷장 안 부품은 지금 기울기 기준 목표
      p.obj.position.set(lerp(fx, to.x, kk), lerp(0.2, to.y, e) + Math.sin(Math.PI * kk) * 0.9, lerp(fz, to.z, kk));
      if (p.grp) p.grp.worldToLocal(p.obj.position);
      p.obj.scale.setScalar(0.5 + 0.5 * kk);
      if (p.door) p.obj.rotation.y = lerp(p.ryOpen, p.ryFin, smooth(clamp01((s - 3.55) / 0.35)));
      if (k >= 1 && !p.popped) { p.popped = true; if (popped++ % 6 === 0) pop(p.grp ? p.grp.localToWorld(p.to.clone()) : p.to, popped); }
    });

    junk.forEach(j => {
      const c = crew[j.ci], k = (s - j.t) / 0.4;
      if (k <= 0 || k >= 1 || s >= c.out[0][2]) { j.o.visible = false; return; }
      const [fx, fz] = c.slots[j.bi], [tx, tz] = c.bin0;
      j.o.visible = true;
      j.o.position.set(lerp(fx, tx, k), 0.2 + Math.sin(Math.PI * k) * 1.1 + lerp(0, 0.3, k), lerp(fz, tz, k));
      j.o.rotation.set(j.spin + k * 6, k * 5, j.spin);
    });
    // 일하는 동안 뚝딱뚝딱·드르륵 배경 소리 (일하는 사람 중 한 명씩 번갈아)
    if (sfx && s >= (frame.next || 0)) {
      const busy = crew.filter(c => !(c.drillWall && s >= c.drillWall.t0 && s < c.photo.t) && !(c.dropDrill && s >= c.dropDrill.t && s < c.dropDrill.t + c.dropDrill.len) && s < c.photo.t && (c.hammer.visible || c.drill.visible));
      if (busy.length) { const c = busy[Math.floor(Math.random() * busy.length)]; if (c.drill.visible) sfx.drill(0.12, 0.6); else sfx.tok(0.75); }
      frame.next = s + 0.15 + Math.random() * 0.1;
    }
    const z = clamp01((s - 4.85) / 0.5);
    cam.zoom = 1 + smooth(z) * 0.05; cam.updateProjectionMatrix();
    if (s > 4.6) { if (!el.classList.contains('fin') && sfx) sfx.ding(); el.classList.add('fin'); }
    renderer.render(scene, cam);
    if (FREEZE != null) { // 영상 만들기용: 효과 글자·플래시·제목을 인트로 시각에 맞춰 멈춰 그림
      el.querySelectorAll('[data-born]').forEach(n => { const age = s - +n.dataset.born; if (age > 0.52 || age < 0) n.remove(); else { n.style.animationPlayState = 'paused'; n.style.animationDelay = (-age) + 's'; } });
      const ttl = el.querySelector('.ttl'); if (ttl) { ttl.style.transition = 'none'; const k = clamp01((s - 4.6) / 0.4); ttl.style.opacity = k; ttl.style.transform = `translateY(${(1 - k) * -8}px)`; }
      canvas.style.transition = 'none'; canvas.style.opacity = 1;
      requestAnimationFrame(frame); return; }
    if (s > END) { done(); return; }
    requestAnimationFrame(frame);
  })(t0);
}
