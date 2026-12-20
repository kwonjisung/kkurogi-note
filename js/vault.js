/* 비밀키로 매출 기록 — 내가 정한 비밀키로 폰에서 매출을 잠근(AES-GCM 암호화) 뒤 서버(/api/vault)에 보관한다.
   · 서버에는 알아볼 수 없는 암호문만 남는다. 비밀키는 서버로 보내지 않는다.
   · 파일 이름(id)도 비밀키에서 만든 값이라, 같은 비밀키를 넣으면 카톡·크롬·다른 폰 어디서든 같은 기록을 연다.
   · 비밀키를 잊으면 아무도(서버·관리자 포함) 되살릴 수 없다.
   · 이 기기에는 비밀키 자체가 아니라 비밀키에서 만든 열쇠(id·암호 키)만 기억한다.
   · 복구 코드(16자리): 비밀키를 잊었을 때를 위한 두 번째 열쇠. 복구 코드로 잠근 '열쇠 상자'(기록 id + 암호 키)를 따로 보관하고,
     복구 코드를 넣으면 상자를 열어 기록을 되찾은 뒤 새 비밀키를 정한다. 복구 코드도 서버로 보내지 않는다.
     상자 위치(복구 열쇠)는 기록 안(암호문 속)에도 넣어 두어, 비밀키를 바꾸면 어느 기기에서든 상자도 새 기록을 가리키게 고친다.
   · 비밀키를 바꾸면 예전 자리에는 'moved' 표시만 남긴다 → 예전 비밀키를 기억하던 다른 폰은 '비밀키가 바뀌었어요'로 연결이 풀림
   Vault.has() / Vault.unlock(secret,{create}) / Vault.forget() / Vault.makeRecovery() / Vault.recover(code) / Vault.changeSecret(secret)
   Vault.save(date, rows, total) → { replaced, month }   Vault.read() → { daily, monthly }  (GSheet.read와 같은 모양) */
(() => {
  const LS = "kk_vault", ITER = 200000, enc = new TextEncoder(), dec = new TextDecoder();
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  const b64 = b => { let s = ""; new Uint8Array(b).forEach(c => s += String.fromCharCode(c)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const norm = s => String(s || "").normalize("NFC").trim();
  let K = null; // { id, key(CryptoKey) }
  async function derive(secret) {
    const base = await crypto.subtle.importKey("raw", enc.encode(norm(secret)), "PBKDF2", false, ["deriveBits", "deriveKey"]);
    const idBits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("kkurogi-note/vault-id/v1"), iterations: ITER }, base, 256);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("kkurogi-note/vault-key/v1"), iterations: ITER }, base, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    return { id: hex(idBits), key };
  }
  // 복구 코드 → 열쇠 상자 위치·암호 키 (비밀키와 다른 소금값)
  const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 0·O·1·I 뺌
  const normCode = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(16)); return [...r].map(x => ALPH[x % 32]).join("").replace(/(.{4})(?=.)/g, "$1-"); };
  async function deriveRc(code) {
    const base = await crypto.subtle.importKey("raw", enc.encode(normCode(code)), "PBKDF2", false, ["deriveBits", "deriveKey"]);
    const idBits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("kkurogi-note/vault-rec-id/v1"), iterations: ITER }, base, 256);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("kkurogi-note/vault-rec-key/v1"), iterations: ITER }, base, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    return { id: hex(idBits), key };
  }
  const jwkOf = k => crypto.subtle.exportKey("jwk", k);
  const keyOf = j => crypto.subtle.importKey("jwk", j, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
  async function remember(k) { const jwk = await crypto.subtle.exportKey("jwk", k.key); try { localStorage.setItem(LS, JSON.stringify({ id: k.id, jwk })); } catch (e) {} }
  async function restore() {
    if (K) return K;
    try { const s = JSON.parse(localStorage.getItem(LS)); if (!s) return null;
      K = { id: s.id, key: await crypto.subtle.importKey("jwk", s.jwk, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]) }; return K; } catch (e) { return null; }
  }
  // 압축(gzip) 후 암호화: 하루 약 5KB → 3년치(900일)도 1MB 안팎. 압축을 못 하는 브라우저는 v1(압축 없음)으로
  const canZip = typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  const pipe = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T("gzip"))).arrayBuffer());
  async function lock(k, doc) { const iv = crypto.getRandomValues(new Uint8Array(12));
    let data = enc.encode(JSON.stringify(doc)), v = "v1";
    if (canZip) { data = await pipe(data, CompressionStream); v = "v2"; }
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.key, data); return v + "." + b64(iv) + "." + b64(ct); }
  async function open(k, blob) { if (blob === "moved") { const e = new Error("비밀키가 바뀌었어요. 새 비밀키를 넣어 주세요"); e.moved = true; throw e; }
    const [v, iv, ct] = String(blob).split(".");
    if (v !== "v1" && v !== "v2") throw new Error("알 수 없는 기록 형식이에요");
    if (v === "v2" && !canZip) throw new Error("이 브라우저는 압축된 기록을 열 수 없어요. 크롬 최신 버전에서 열어 주세요");
    let plain;
    try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, k.key, unb64(ct))); }
    catch (e) { throw new Error("비밀키가 맞지 않아요"); }
    if (v === "v2") plain = await pipe(plain, DecompressionStream);
    return JSON.parse(dec.decode(plain)); }
  async function fetchDoc(k) {
    let r; try { r = await fetch("/api/vault?id=" + k.id, { cache: "no-store" }); } catch (e) { throw new Error("인터넷 연결을 확인해 주세요"); }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("기록을 불러오지 못했어요 (" + r.status + ")");
    const j = await r.json();
    try { return { doc: await open(k, j.blob), etag: j.etag }; }
    catch (e) { if (e.moved && K && K.id === k.id) { K = null; try { localStorage.removeItem(LS); } catch (_) {} } e.etag = j.etag; throw e; }
  }
  async function putDoc(k, doc, etag, kind) { return putRaw(k.id, await lock(k, doc), etag, kind); }
  const TOO_BIG = "기록이 너무 커져서 저장할 수 없어요. 엑셀 파일로 받아 두고 오래된 날짜를 🗑️ 삭제해 주세요";
  async function putRaw(id, blob, etag, kind) {
    if (blob.length > 5_500_000) throw new Error(TOO_BIG);   // 서버는 한 번에 6MB까지만 받음 → 보내기 전에 미리 확인
    const r = await fetch("/api/vault", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, blob, etag: etag || null, ...(kind ? { kind } : {}) }) });
    if (r.status === 409) { const e = new Error("conflict"); e.conflict = true; throw e; }
    if (r.status === 413) throw new Error(TOO_BIG);
    if (!r.ok) throw new Error("저장하지 못했어요 (" + r.status + ")");
  }
  // 읽고 → 고치고 → 저장. 다른 기기가 그사이 저장했으면 다시 읽어서 다시 적용 (서로 덮어쓰지 않게)
  async function update(fn) {
    const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요");
    for (let i = 0; i < 4; i++) {
      const cur = await fetchDoc(k), doc = cur ? cur.doc : { v: 1, days: {} };
      const out = fn(doc);
      try { await putDoc(k, doc, cur && cur.etag); return out; } catch (e) { if (!e.conflict) throw e; }
    }
    throw new Error("다른 기기에서 동시에 저장 중이에요. 잠시 뒤 다시 눌러 주세요");
  }
  const dayName = d => "일월화수목금토"[new Date(d + "T00:00").getDay()];
  const label = d => `${d} (${dayName(d)})`;
  const list = doc => Object.values(doc.days || {}).sort((a, b) => a.date.localeCompare(b.date));
  // 하루 오더 → 배송 건수(고객 단위, 배송+조립 포함)·배송 무게(반품 제외)·조립 시간 합. 취소 건 제외. 매출계산 '오늘 현황'과 같은 기준
  const dayStat = window.dayStat = rows => { const live = (rows || []).filter(o => !o.cx), g = new Set(); let kg = 0, pat = 0;
    live.forEach(o => { const t = String(o.tags || ""), del = /배송/.test(t) && !/반품/.test(t);
      if (del) { g.add((o.name || "") + "|" + (o.address || "") || Math.random()); kg += Number(o.weight) || 0; } pat += Number(o.pat) || 0; });
    return { del: g.size, kg: Math.round(kg * 10) / 10, pat }; };
  // 매출 한 달 = 그달 20일 ~ 다음 달 19일 (예: '2026-12' = 12.20 ~ 1.19). 1~19일은 앞달 기간에 들어감
  const period = window.payPeriod || (window.payPeriod = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7), dd = +d.slice(8, 10);
    if (dd >= 20) return d.slice(0, 7); const p = new Date(y, m - 2, 1); return p.getFullYear() + "-" + String(p.getMonth() + 1).padStart(2, "0"); });
  const periodRange = window.periodRange || (window.periodRange = ym => { const m = +ym.slice(5); return `${m}.20 ~ ${m % 12 + 1}.19`; });
  const monthOf = daily => { const by = new Map();
    daily.forEach(r => { const m = period(r.date), o = by.get(m) || { ym: m, days: 0, n: 0, w: 0, sum: 0, del: 0, kg: 0, pat: 0 }; o.days++; o.n += r.n; o.w += r.w; o.sum += r.sum; o.del += r.del || 0; o.kg += r.kg || 0; o.pat += r.pat || 0; by.set(m, o); });
    return [...by.values()].sort((a, b) => a.ym.localeCompare(b.ym)).map(o => ({ ...o, avg: Math.round(o.sum / Math.max(1, o.days)) })); };
  window.monthOf = monthOf;
  const summarize = days => {
    const daily = days.map(d => ({ date: d.date, label: label(d.date), n: d.n, w: d.w, c: d.c || 0, sum: d.sum, ...dayStat(d.orders) }));
    const monthly = monthOf(daily);
    return { daily, monthly };
  };
  const pickRow = o => ({ cx: o.cx || "", ...(o.raw ? { raw: o.raw } : {}), seq: o.seq ?? "", name: o.name || "", tags: Array.isArray(o.tags) ? o.tags.join(", ") : (o.tags || ""), address: o.address || "", time: o.time || "", pat: Number(o.pat) || 0, weight: Number(o.weight) || "", items: o.items || "", sum: Number(o.sum) || 0, warn: !!o.warn });
  const now = () => new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
  let xp = null;
  const xlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : xp || (xp = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "js/vendor/xlsx.mini.min.js";
    s.onload = () => ok(window.XLSX); s.onerror = () => { xp = null; no(new Error("엑셀 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요")); };
    document.head.appendChild(s);
  }));
  const HEAD = ["날짜", "순번", "이름", "구분", "주소", "시간", "PAT(분)", "중량(kg)", "내역", "금액", "확인", "저장 시각", "원본(수정용)"];
  // v1.77에서 잠깐 쓰던 '내 폰에 저장'(IndexedDB) 기록이 있으면 비밀키 기록으로 옮긴다
  function oldLocal() { return new Promise(ok => { try { const r = indexedDB.open("kkurogi-sales", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("days", { keyPath: "date" });
    r.onsuccess = () => { try { const t = r.result.transaction("days", "readonly").objectStore("days").getAll(); t.onsuccess = () => { ok(t.result || []); r.result.close(); }; t.onerror = () => ok([]); } catch (e) { ok([]); } };
    r.onerror = () => ok([]); } catch (e) { ok([]); } }); }

  window.Vault = {
    has: () => { try { return !!localStorage.getItem(LS); } catch (e) { return false; } },
    minLen: 8,
    // 비밀키 확인: 기록이 있으면 열어 보고, 없으면 create일 때만 새로 만든다
    async unlock(secret, { create = false } = {}) {
      if (norm(secret).length < 8) throw new Error("비밀키는 8자 이상으로 정해 주세요");
      const k = await derive(secret), cur = await fetchDoc(k);
      if (!cur && !create) return { exists: false };
      if (!cur) await putDoc(k, { v: 1, days: {}, createdAt: now() }, null);
      K = k; await remember(k);
      let moved = 0; const old = await oldLocal();
      if (old.length) { await update(doc => { old.forEach(r => { if (!doc.days[r.date]) { doc.days[r.date] = { date: r.date, n: r.n, w: r.w, sum: r.sum, orders: r.orders, savedAt: r.savedAt }; moved++; } }); });
        try { indexedDB.deleteDatabase("kkurogi-sales"); } catch (e) {} }
      return { exists: !!cur, created: !cur, days: cur ? Object.keys(cur.doc.days || {}).length : 0, moved };
    },
    // 하루 기록 완전 삭제 (암호문 안에서 그 날짜를 빼고 다시 잠가 저장)
    async removeDay(date) { let had = false; await update(doc => { had = !!(doc.days || {})[date]; delete doc.days[date]; }); return had; },
    // 복구 코드 새로 만들기 (예전 코드는 못 쓰게 됨). 돌려준 코드는 화면에만 보여 주고 어디에도 저장 안 함
    async makeRecovery() {
      const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요");
      const code = newCode(), rk = await deriveRc(code), jwk = await jwkOf(k.key);
      await putDoc(rk, { v: 1, kind: "rec", id: k.id, jwk, at: now() }, null, "rec");
      let old = null; const rjwk = await jwkOf(rk.key);
      await update(doc => { old = doc.rc || null; doc.rc = { id: rk.id, jwk: rjwk }; });
      if (old && old.id !== rk.id) { try { const ok = await keyOf(old.jwk), cur = await fetchDoc({ id: old.id, key: ok }); if (cur) await putRaw(old.id, "moved", cur.etag, "moved"); } catch (e) {} }
      return code;
    },
    // 복구 코드로 기록 되찾기 → 이 기기를 연결 (그 뒤 새 비밀키를 정하게 함)
    async recover(code) {
      if (normCode(code).length !== 16) throw new Error("복구 코드는 16자리예요 (예: ABCD-EFGH-JKLM-NPQR)");
      const rk = await deriveRc(code); let box;
      try { box = await fetchDoc(rk); } catch (e) { if (e.moved) throw new Error("이 복구 코드는 새 코드로 바뀌어서 더 이상 쓸 수 없어요"); if (/비밀키가 맞지/.test(e.message)) throw new Error("복구 코드가 맞지 않아요"); throw e; }
      if (!box || box.doc.kind !== "rec") throw new Error("이 복구 코드로 저장된 기록이 없어요. 글자를 다시 확인해 주세요");
      const k = { id: box.doc.id, key: await keyOf(box.doc.jwk) }, cur = await fetchDoc(k);
      if (!cur) throw new Error("기록이 없어요");
      K = k; await remember(k);
      return { days: Object.keys(cur.doc.days || {}).length };
    },
    // 비밀키 바꾸기: 기록을 새 비밀키 자리로 옮기고, 복구 상자도 새 자리를 가리키게, 예전 자리는 'moved'
    async changeSecret(secret) {
      if (norm(secret).length < 8) throw new Error("비밀키는 8자 이상으로 정해 주세요");
      const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요");
      const k2 = await derive(secret); if (k2.id === k.id) throw new Error("지금 비밀키와 같아요");
      let taken = null; try { taken = await fetchDoc(k2); } catch (e) { taken = true; }
      if (taken) throw new Error("이미 다른 기록에 쓰이는 비밀키예요. 다른 걸로 정해 주세요");
      const cur = await fetchDoc(k); const doc = cur ? cur.doc : { v: 1, days: {} };
      await putDoc(k2, doc, null);
      if (doc.rc) { try { const rk = { id: doc.rc.id, key: await keyOf(doc.rc.jwk) }, box = await fetchDoc(rk);
        if (box) await putDoc(rk, { ...box.doc, id: k2.id, jwk: await jwkOf(k2.key), at: now() }, box.etag, "rec"); } catch (e) {} }
      if (cur) { try { await putRaw(k.id, "moved", cur.etag, "moved"); } catch (e) {} }
      K = k2; await remember(k2);
      return { hasRecovery: !!doc.rc };
    },
    async hasRecovery() { const k = await restore(); if (!k) return false; const cur = await fetchDoc(k); return !!(cur && cur.doc.rc); },
    forget() { K = null; try { localStorage.removeItem(LS); } catch (e) {} },
    async save(date, orders, total) {
      let replaced = false;
      const doc = await update(doc => { replaced = !!doc.days[date];
        const live = orders.filter(o => !o.cx);
        doc.days[date] = { date, n: live.length, w: live.filter(o => o.warn).length, c: orders.length - live.length, sum: total, orders: orders.map(pickRow), savedAt: now() }; return doc; });
      const m = summarize(list(doc)).monthly.find(x => x.ym === period(date));
      return { replaced, month: m ? { ym: m.ym, days: m.days, sum: m.sum } : null };
    },
    // 저장한 하루를 다시 꺼내기 (매출계산에 불러와서 수정용)
    async getDay(date) { const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요"); const cur = await fetchDoc(k); return cur && cur.doc.days[date] || null; },
    async read() { const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요"); const cur = await fetchDoc(k); return summarize(cur ? list(cur.doc) : []); },
    async exportXlsx() {
      const k = await restore(); if (!k) throw new Error("비밀키를 먼저 입력해 주세요");
      const [X, cur] = await Promise.all([xlsx(), fetchDoc(k)]), days = cur ? list(cur.doc) : [];
      if (!days.length) throw new Error("저장된 매출이 없어요");
      const { daily, monthly } = summarize(days), wb = X.utils.book_new();
      const add = (name, aoa, cols) => { const ws = X.utils.aoa_to_sheet(aoa); ws["!cols"] = cols.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, name); };
      add("일별 합계", [["날짜", "오더", "취소", "확인 필요", "매출"], ...daily.slice().reverse().map(r => [r.label, r.n, r.c, r.w, r.sum])], [17, 6, 6, 9, 12]);
      add("월별 합계", [["월", "근무일", "오더", "매출", "하루 평균"], ...monthly.slice().reverse().map(m => [m.ym, m.days, m.n, m.sum, m.avg])], [9, 7, 6, 12, 11]);
      add("매출", [HEAD, ...days.slice().reverse().flatMap(d => d.orders.map(o => [label(d.date), o.seq, o.name, o.tags, o.address, o.time, o.pat, o.weight, o.items, o.sum, o.cx || (o.warn ? "확인 필요" : ""), d.savedAt, o.raw ? JSON.stringify(o.raw) : ""]))], [17, 5, 8, 10, 28, 9, 7, 8, 40, 10, 9, 19, 12]);
      const name = `꾸러기매출_${new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })}.xlsx`;
      return { blob: new Blob([X.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name, days: days.length };
    },
    async importXlsx(file) {
      const X = await xlsx(), wb = X.read(await file.arrayBuffer(), { type: "array" });
      const ws = wb.Sheets["매출"]; if (!ws) throw new Error("꾸러기 수첩에서 받은 엑셀 파일이 아니에요 ('매출' 탭이 없어요)");
      const rows = X.utils.sheet_to_json(ws, { header: 1, raw: true }).slice(1).filter(r => /^\d{4}-\d{2}-\d{2}/.test(String(r[0] || "")));
      const by = new Map();
      for (const r of rows) { const d = String(r[0]).slice(0, 10), x = by.get(d) || { date: d, orders: [], savedAt: r[11] || "" };
        const chk = String(r[10] || ""), cx = /취소/.test(chk) ? chk : "";
        let raw = null; try { raw = r[12] ? JSON.parse(r[12]) : null; } catch (e) {}
        x.orders.push(pickRow({ cx, raw, seq: r[1], name: r[2], tags: r[3], address: r[4], time: r[5], pat: r[6], weight: r[7], items: r[8], sum: r[9], warn: !cx && !!chk })); by.set(d, x); }
      if (!by.size) throw new Error("파일에 매출 기록이 없어요");
      await update(doc => { by.forEach(x => { const live = x.orders.filter(o => !o.cx); doc.days[x.date] = { ...x, n: live.length, w: live.filter(o => o.warn).length, c: x.orders.length - live.length, sum: x.orders.reduce((t, o) => t + o.sum, 0) }; }); });
      return { days: by.size, orders: rows.length };
    }
  };
})();
