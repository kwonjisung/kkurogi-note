// 내 구글시트 저장 — 화면 코드와 분리된 저장 계층.
// 구글 로그인(Google Identity Services)으로 'drive.file' 권한만 받아서, 그 사람 드라이브에 '꾸러기 매출' 시트를 만들고 거기에만 쓴다.
// drive.file 권한은 이 앱이 만든 파일만 볼 수 있어서, 그 사람의 다른 드라이브 파일은 볼 수 없다.
// 시트 ID는 이 기기에만 저장(kk_gsheet). 로그인 앱 ID(클라이언트 ID)는 data/config.json 의 googleClientId.
(function () {
  const KEY = "kk_gsheet", SCOPE = "https://www.googleapis.com/auth/drive.file";
  const API = "https://sheets.googleapis.com/v4/spreadsheets";
  const DETAIL = "매출", DAILY = "일별 합계", MONTH = "월별 합계", LAYOUT = 3;
  const HEAD = ["날짜", "순번", "고객", "태그", "주소", "시간", "PAT(분)", "중량(kg)", "항목", "금액", "확인 필요", "저장 시각", "원본(수정용)"]; // 원본 칸(숨김): 다시 불러와 고칠 때 부가서비스·인원까지 되살리는 용도
  const HEAD2 = ["날짜", "오더 수", "확인 필요", "예상 매출", "저장 시각"];
  // 매출 한 달 = 그달 20일 ~ 다음 달 19일 (예: '2026-12' = 12.20 ~ 1.19). 1~19일은 앞달 기간에 들어감
  const period = window.payPeriod || (window.payPeriod = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7), dd = +d.slice(8, 10);
    if (dd >= 20) return d.slice(0, 7); const p = new Date(y, m - 2, 1); return p.getFullYear() + "-" + String(p.getMonth() + 1).padStart(2, "0"); });
  const periodRange = window.periodRange || (window.periodRange = ym => { const m = +ym.slice(5); return `${m}.20 ~ ${m % 12 + 1}.19`; });
  const HEAD3 = ["기간(20일~19일)", "근무일", "오더 수", "확인 필요", "매출 합계", "하루 평균"];
  const ls = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} },
    del() { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
  let clientId = "", tokenClient = null, token = null, tokenExp = 0, gisP = null;
  // 구글 접근 열쇠(토큰)는 1시간짜리라, 받은 걸 이 기기에 유효시간까지 보관해서 새로고침해도 다시 로그인하지 않게 한다
  const TOK = "kk_gtok";
  try { const t = JSON.parse(localStorage.getItem(TOK)); if (t && t.exp > Date.now() + 60000) { token = t.t; tokenExp = t.exp; } } catch (e) {}
  const keepTok = () => { try { localStorage.setItem(TOK, JSON.stringify({ t: token, exp: tokenExp })); } catch (e) {} };
  const dropTok = () => { token = null; tokenExp = 0; try { localStorage.removeItem(TOK); } catch (e) {} };

  const loadGis = () => gisP || (gisP = new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error("구글 로그인 화면을 불러오지 못했어요. 인터넷 연결을 확인하세요")); };
    document.head.appendChild(s);
  }));

  // 토큰 받기 (처음엔 구글 로그인·허용 창, 그다음부턴 대부분 창이 잠깐 떴다 사라짐). 1시간 유효.
  async function getToken(interactive) {
    // 계정을 새로 고르는 경우(interactive)엔 보관한 열쇠를 쓰지 않고 새로 받음 (다른 사람 열쇠가 남아 있을 수 있어서)
    if (!interactive && token && Date.now() < tokenExp - 60000) return token;
    if (interactive) dropTok();
    if (!clientId) throw new Error("구글 로그인 설정이 아직 없어요 (data/config.json의 googleClientId)");
    await loadGis();
    return new Promise((res, rej) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: SCOPE,
        callback: r => {
          if (r.error) return rej(new Error(r.error === "access_denied" ? "구글 허용을 취소했어요" : `구글 로그인 실패 (${r.error})`));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error("시트 저장 권한을 체크하지 않았어요. 다시 연결하고 체크해 주세요"));
          token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) || 3600) * 1000; keepTok(); res(token);
        },
        error_callback: e => rej(new Error(e && e.type === "popup_closed" ? "구글 로그인 창을 닫았어요" : e && e.type === "popup_failed_to_open" ? "팝업이 막혔어요. 브라우저에서 팝업을 허용해 주세요" : "구글 로그인에 실패했어요"))
      });
      const saved = ls.get();
      tokenClient.requestAccessToken({ prompt: interactive || !saved ? "consent select_account" : "" });
    });
  }

  async function call(method, url, body, retry = true) {
    const t = await getToken(false);
    const r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { dropTok(); if (retry) return call(method, url, body, false); throw Object.assign(new Error("구글 로그인이 만료됐어요. 다시 눌러 주세요"), { code: 401 }); } // 열쇠가 만료됐으면 한 번 새로 받아서 다시 시도
    if (r.status === 404) throw Object.assign(new Error("연결된 시트를 찾을 수 없어요 (지웠거나 휴지통에 있음)"), { code: 404 });
    // 403: 다른 구글 계정으로 로그인됐거나(시트 주인과 다름) 시트 권한을 체크하지 않은 경우
    if (/quota|storage/i.test((j.error && j.error.message) || "")) throw Object.assign(new Error("구글 저장공간이 가득 차서 시트를 만들거나 저장할 수 없어요. Google One에서 공간을 비워 주세요"), { code: 507 });
    if (r.status === 403 && !/has not been used|is disabled|SERVICE_DISABLED/i.test((j.error && j.error.message) || "")) throw Object.assign(new Error(/\/spreadsheets$/.test(url.split("?")[0]) && method === "POST" ? "이 구글 계정에 새 시트를 만들 수 없어요. 구글 저장공간(Google One)이 가득 찼는지 먼저 확인해 주세요 — 가득 차면 새 파일을 못 만들어요. 회사·학교 계정이면 관리자가 막았을 수도 있어요" : "이 구글 계정으로는 연결된 시트에 접근할 수 없어요"), { code: 403, raw: (j.error && j.error.message) || "" });
    if (!r.ok) {
      const m = (j.error && j.error.message) || "";
      if (/has not been used|is disabled|SERVICE_DISABLED/i.test(m)) throw new Error("관리자 설정이 아직 덜 됐어요: Google Cloud에서 'Google Sheets API'를 사용 설정해야 해요. 켠 뒤 몇 분 지나서 다시 눌러 주세요");
      throw new Error(m || `시트 오류 (${r.status})`);
    }
    return j;
  }
  const q = n => `'${n.replace(/'/g, "''")}'`;

  const hdr = h => ({ values: h.map(t => ({ userEnteredValue: { stringValue: t } })) });
  async function create() {
    const j = await call("POST", API, {
      properties: { title: "꾸러기 매출", locale: "ko_KR", timeZone: "Asia/Seoul" },
      sheets: [
        { properties: { title: DAILY }, data: [{ rowData: [hdr(HEAD2)] }] },
        { properties: { title: MONTH }, data: [{ rowData: [hdr(HEAD3)] }] },
        { properties: { title: DETAIL }, data: [{ rowData: [hdr(HEAD)] }] }
      ]
    });
    const v = { id: j.spreadsheetId, url: j.spreadsheetUrl, sheets: Object.fromEntries(j.sheets.map(s => [s.properties.title, s.properties.sheetId])) };
    ls.set(v); return v;
  }

  // 보기 좋게 꾸미기 (한 번만): 머리줄 진한 색·굵게, 줄무늬, 칸 너비, 숫자 형식(원·건·분·kg), 탭 색·순서, 덜 중요한 칸은 '숨기기'
  const rgb = h => ({ red: parseInt(h.slice(1, 3), 16) / 255, green: parseInt(h.slice(3, 5), 16) / 255, blue: parseInt(h.slice(5, 7), 16) / 255 });
  const MONEY = '#,##0"원"';
  const LOOK = {
    [DAILY]: { tab: "#ff8a3d", i: 0, w: [128, 76, 84, 120, 150], hide: [4], center: [0, 1, 2], fmt: { 1: '0"건"', 2: '0"건"', 3: MONEY }, warn: 2 },
    [MONTH]: { tab: "#4caf7d", i: 1, w: [90, 76, 84, 84, 130, 120], hide: [], center: [0, 1, 2, 3], fmt: { 1: '0"일"', 2: '0"건"', 3: '0"건"', 4: MONEY, 5: MONEY } },
    [DETAIL]: { tab: "#8a8f98", i: 2, w: [128, 52, 96, 120, 240, 104, 72, 86, 280, 100, 84, 150, 80], hide: [4, 8, 11, 12], center: [0, 1, 5, 10], fmt: { 6: '0"분"', 7: '0.00"kg"', 9: MONEY }, warn: 10 }
  };
  async function setup(s) {
    const meta = await call("GET", `${API}/${s.id}?fields=sheets(properties(sheetId,title),bandedRanges(bandedRangeId))`);
    const have = Object.fromEntries(meta.sheets.map(x => [x.properties.title, x]));
    if (!have[MONTH]) { // 예전에 만든 시트엔 월별 탭이 없음 → 추가
      const r = await call("POST", `${API}/${s.id}:batchUpdate`, { requests: [{ addSheet: { properties: { title: MONTH } } }] });
      const id = r.replies[0].addSheet.properties.sheetId; have[MONTH] = { properties: { sheetId: id, title: MONTH } };
      await call("PUT", `${API}/${s.id}/values/${encodeURIComponent(q(MONTH) + "!A1")}?valueInputOption=RAW`, { values: [HEAD3] });
    }
    s.sheets = Object.fromEntries(Object.entries(have).map(([t, x]) => [t, x.properties.sheetId]));
    await call("PUT", `${API}/${s.id}/values/${encodeURIComponent(q(DETAIL) + "!A1")}?valueInputOption=RAW`, { values: [HEAD] }); // 예전 시트에도 새 머리줄(원본 칸) 반영
    const req = [];
    for (const [t, L] of Object.entries(LOOK)) {
      const id = s.sheets[t]; if (id == null) continue;
      (have[t].bandedRanges || []).forEach(b => req.push({ deleteBanding: { bandedRangeId: b.bandedRangeId } }));
      req.push({ updateSheetProperties: { properties: { sheetId: id, index: L.i, tabColorStyle: { rgbColor: rgb(L.tab) }, gridProperties: { frozenRowCount: 1 } }, fields: "index,tabColorStyle,gridProperties.frozenRowCount" } });
      req.push({ addBanding: { bandedRange: { range: { sheetId: id, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: L.w.length }, rowProperties: { headerColorStyle: { rgbColor: rgb("#2b2f36") }, firstBandColorStyle: { rgbColor: rgb("#ffffff") }, secondBandColorStyle: { rgbColor: rgb("#f4f5f7") } } } } });
      req.push({ repeatCell: { range: { sheetId: id, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, foregroundColorStyle: { rgbColor: rgb("#ffffff") } }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE" } }, fields: "userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)" } });
      req.push({ updateDimensionProperties: { range: { sheetId: id, dimension: "ROWS", startIndex: 0, endIndex: 1 }, properties: { pixelSize: 34 }, fields: "pixelSize" } });
      L.w.forEach((px, c) => req.push({ updateDimensionProperties: { range: { sheetId: id, dimension: "COLUMNS", startIndex: c, endIndex: c + 1 }, properties: { pixelSize: px, hiddenByUser: L.hide.includes(c) }, fields: "pixelSize,hiddenByUser" } }));
      L.center.forEach(c => req.push({ repeatCell: { range: { sheetId: id, startRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 }, cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } }, fields: "userEnteredFormat.horizontalAlignment" } }));
      Object.entries(L.fmt).forEach(([c, pat]) => req.push({ repeatCell: { range: { sheetId: id, startRowIndex: 1, startColumnIndex: +c, endColumnIndex: +c + 1 }, cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: pat } } }, fields: "userEnteredFormat.numberFormat" } }));
      if (L.warn != null) req.push({ addConditionalFormatRule: { index: 0, rule: { ranges: [{ sheetId: id, startRowIndex: 1, startColumnIndex: L.warn, endColumnIndex: L.warn + 1 }],
        booleanRule: { condition: { type: "CUSTOM_FORMULA", values: [{ userEnteredValue: `=AND(${String.fromCharCode(65 + L.warn)}2<>"",${String.fromCharCode(65 + L.warn)}2<>0)` }] }, format: { textFormat: { bold: true, foregroundColorStyle: { rgbColor: rgb("#e0661b") } }, backgroundColorStyle: { rgbColor: rgb("#fff3e6") } } } } } });
    }
    await call("POST", `${API}/${s.id}:batchUpdate`, { requests: req });
    s.v = LAYOUT; ls.set(s);
  }

  // 날짜순(매출은 날짜→순번)으로 정렬하고, 일별 합계로 월별 합계를 다시 계산해 통째로 씀
  // 정렬은 시트 기능(sortRange) 대신 직접: 서식만 있는 빈 줄까지 정렬돼 데이터가 맨 아래(1000번째 줄 근처)로 밀려가던 문제 방지
  // 데이터 줄만 모아 날짜순(매출은 날짜→순번)으로 정렬해 2번째 줄부터 빈틈없이 다시 씀 (이미 아래로 밀린 시트도 이걸로 올라옴)
  async function compact(s, title, ncol, cmp) {
    const L = String.fromCharCode(64 + ncol);
    const r = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A2:" + L)}?valueRenderOption=UNFORMATTED_VALUE`);
    const rows = (r.values || []).filter(x => x && x.some(v => v !== "" && v != null)).map(x => { const y = x.slice(0, ncol); while (y.length < ncol) y.push(""); return y; });
    rows.sort(cmp);
    await call("POST", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A2:" + L)}:clear`, {});
    if (rows.length) await call("PUT", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A2")}?valueInputOption=RAW`, { values: rows });
    return rows;
  }
  async function tidyUp(s) {
    // 머리줄 바로 아래에 줄을 끼워 넣으면 머리줄 서식(흰 굵은 글씨)을 물려받아 글씨가 안 보임 → 2번째 줄부터 검정 보통 글씨로 되돌림
    await call("POST", `${API}/${s.id}:batchUpdate`, { requests: Object.keys(LOOK).filter(t => s.sheets[t] != null).map(t => ({ repeatCell: {
      range: { sheetId: s.sheets[t], startRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: false, foregroundColorStyle: { rgbColor: rgb("#222222") } } } },
      fields: "userEnteredFormat.textFormat.bold,userEnteredFormat.textFormat.foregroundColorStyle" } })) });
    const byDate = (a, b) => String(a[0]).localeCompare(String(b[0]));
    await compact(s, DAILY, HEAD2.length, byDate);
    await compact(s, DETAIL, HEAD.length, (a, b) => byDate(a, b) || ((+a[1] || 999) - (+b[1] || 999)));
    const d = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(DAILY) + "!A2:D")}?valueRenderOption=UNFORMATTED_VALUE`);
    const by = new Map();
    (d.values || []).forEach(([date, n, w, sum]) => { if (!/^\d{4}-\d{2}-\d{2}/.test(String(date || ""))) return; const m = period(String(date).slice(0, 10));
      const o = by.get(m) || { days: 0, n: 0, w: 0, sum: 0 }; o.days++; o.n += +n || 0; o.w += +w || 0; o.sum += +sum || 0; by.set(m, o); });
    const rows = [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, o]) => [`${m} (${periodRange(m)})`, o.days, o.n, o.w, o.sum, Math.round(o.sum / Math.max(1, o.days))]);
    await call("POST", `${API}/${s.id}/values/${encodeURIComponent(q(MONTH) + "!A2:F")}:clear`, {});
    if (rows.length) await call("PUT", `${API}/${s.id}/values/${encodeURIComponent(q(MONTH) + "!A2")}?valueInputOption=RAW`, { values: rows });
    return rows;
  }

  // 같은 날짜 줄을 지우고 새로 쓴다 (다시 저장해도 겹치지 않게)
  async function replaceDate(s, title, date, rows) {
    const col = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A:A")}`);
    const vals = (col.values || []).map(r => String(r[0] || ""));
    const hit = []; vals.forEach((v, i) => { if (i > 0 && v.slice(0, 10) === date) hit.push(i); }); // 요일 붙은 날짜도 같은 날로
    if (hit.length) {
      // 이어진 줄끼리 묶어서 아래쪽부터 지움
      const groups = []; hit.forEach(i => { const g = groups[groups.length - 1]; if (g && g[1] === i) g[1] = i + 1; else groups.push([i, i + 1]); });
      await call("POST", `${API}/${s.id}:batchUpdate`, { requests: groups.reverse().map(([a, b]) => ({ deleteDimension: { range: { sheetId: s.sheets[title], dimension: "ROWS", startIndex: a, endIndex: b } } })) });
    }
    if (rows.length) await call("POST", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { values: rows });
    return hit.length;
  }

  window.GSheet = {
    // 구글 로그인 스크립트는 처음부터 받지 않고, 저장 칸이 화면에 보이거나 버튼에 손이 닿을 때 받는다 (첫 화면을 가볍게)
    init(cfg) { clientId = (cfg && cfg.googleClientId) || ""; },
    preload() { if (clientId) loadGis().catch(() => {}); },
    ready: () => !!clientId,
    linked: () => ls.get(),
    // date: 'YYYY-MM-DD', orders: [{seq,name,tags,address,time,pat,weight,items,sum,warn}], total
    async save(date, orders, total) {
      let s = ls.get();
      if (!s) { await getToken(true); s = await create(); }
      const now = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
      const [yy, mm, dd] = date.split("-").map(Number), dayName = "일월화수목금토"[new Date(yy, mm - 1, dd).getDay()];
      const label = `${date} (${dayName})`; // 시트에 보이는 날짜: 2026-12-01 (화)
      const rows = orders.map(o => [label, o.seq ?? "", o.name || "", (o.tags || []).join(", "), o.address || "", o.time || "", Number(o.pat) || 0, Number(o.weight) || "", o.items || "", o.sum, o.cx || (o.warn ? "확인 필요" : ""), now, o.raw ? JSON.stringify(o.raw) : ""]);
      const live = orders.filter(o => !o.cx); // 주문 후 취소 건은 오더 수에서 뺌 (매출 칸에는 0원 또는 보전 금액으로 남음)
      const daily = [[label, live.length, live.filter(o => o.warn).length, total, now]];
      const write = async s => {
        if (s.v !== LAYOUT) await setup(s);
        const replaced = await replaceDate(s, DETAIL, date, rows);
        await replaceDate(s, DAILY, date, daily);
        const months = await tidyUp(s);
        const p = period(date), m = months.find(r => String(r[0]).startsWith(p));
        return { url: s.url, replaced: replaced > 0, month: m ? { ym: p, days: m[1], sum: m[4] } : null };
      };
      try { return await write(s); }
      catch (e) {
        if (e.code !== 403 && e.code !== 404) throw e;
        // 시트가 없거나 지금 계정으로 접근이 안 되면: 연결을 풀고, 계정을 다시 고르게 한 뒤 새 시트를 만들어 저장
        ls.del(); dropTok();
        await getToken(true); const ns = await create();
        const r = await write(ns); r.newSheet = true; return r;
      }
    },
    // 저장한 하루를 다시 꺼내기 (매출계산에 불러와서 수정용) — 원본 칸이 있으면 그대로, 없으면(예전 저장) 보이는 값으로
    async readDay(date) {
      const s = ls.get(); if (!s) throw new Error("구글시트가 연결돼 있지 않아요");
      const d = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(DETAIL) + "!A2:M")}?valueRenderOption=UNFORMATTED_VALUE`);
      return (d.values || []).filter(r => String(r[0] || "").slice(0, 10) === date).map(r => {
        let raw = null; try { raw = r[12] ? JSON.parse(r[12]) : null; } catch (e) {}
        const chk = String(r[10] || "");
        return { raw, seq: r[1] ?? "", name: r[2] || "", tags: r[3] || "", address: r[4] || "", time: r[5] || "", pat: +r[6] || 0, weight: r[7] === "" || r[7] == null ? "" : +r[7], items: r[8] || "", sum: +r[9] || 0, cx: /취소/.test(chk) ? chk : "", warn: chk === "확인 필요" };
      });
    },
    // 하루 기록 완전 삭제: 매출 상세·일별 합계에서 그 날짜 줄을 지우고 월별 합계를 다시 계산
    async removeDay(date) {
      const s = ls.get(); if (!s) throw new Error("구글시트가 연결돼 있지 않아요");
      const n = await replaceDate(s, DETAIL, date, []); await replaceDate(s, DAILY, date, []); await tidyUp(s); return n;
    },
    open() { const s = ls.get(); if (s) window.open(s.url, "_blank", "noopener"); },
    // 연결된 시트에서 일별 합계를 읽어 와서 일별·월별로 정리 (보기 화면용)
    async read() {
      const s = ls.get(); if (!s) throw new Error("구글시트가 연결돼 있지 않아요");
      try {
        const d = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(DAILY) + "!A2:D")}?valueRenderOption=UNFORMATTED_VALUE`);
        const daily = (d.values || []).filter(r => /^\d{4}-\d{2}-\d{2}/.test(String(r[0] || "")))
          .map(([date, n, w, sum]) => ({ date: String(date).slice(0, 10), label: String(date), n: +n || 0, w: +w || 0, sum: +sum || 0 }))
          .sort((a, b) => a.date.localeCompare(b.date));
        // 배송 건수·무게·조립 시간은 매출 상세(C:K 이름·구분·주소·…)에서 날짜별로 계산
        try { const dt = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(DETAIL) + "!A2:K")}?valueRenderOption=UNFORMATTED_VALUE`), per = new Map();
          (dt.values || []).forEach(r => { const d = String(r[0] || "").slice(0, 10); if (!per.has(d)) per.set(d, []); per.get(d).push({ name: r[2], tags: r[3], address: r[4], pat: r[6], weight: r[7], cx: /취소/.test(String(r[10] || "")) ? "취소" : "" }); });
          if (window.dayStat) daily.forEach(r => Object.assign(r, window.dayStat(per.get(r.date))));
        } catch (e) {}
        const monthly = window.monthOf ? window.monthOf(daily) : [];
        return { daily, monthly, url: s.url };
      } catch (e) { if (e.code === 404 || e.code === 403) { ls.del(); dropTok(); throw new Error(e.message + '. 연결을 해제했어요 — 다시 저장하면 새로 연결돼요'); } throw e; }
    },
    // 이 기기에 연결 정보가 없을 때(새 폰·다른 브라우저): 구글 로그인 후 내 드라이브에서 이 앱이 만든 '꾸러기 매출' 시트를 찾아 연결
    async connect() {
      if (ls.get()) return { found: true };
      await getToken(true);
      const f = await call("GET", "https://www.googleapis.com/drive/v3/files?" + new URLSearchParams({ q: "name='꾸러기 매출' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false", orderBy: "modifiedTime desc", pageSize: "1", fields: "files(id)" }));
      const id = f.files && f.files[0] && f.files[0].id; if (!id) return { found: false };
      const j = await call("GET", `${API}/${id}?fields=spreadsheetId,spreadsheetUrl,sheets.properties`);
      ls.set({ id: j.spreadsheetId, url: j.spreadsheetUrl, sheets: Object.fromEntries(j.sheets.map(s => [s.properties.title, s.properties.sheetId])) });
      return { found: true };
    },
    unlink() {
      const s = ls.get(); ls.del();
      if (token && window.google && google.accounts && google.accounts.oauth2) try { google.accounts.oauth2.revoke(token, () => {}); } catch (e) {}
      dropTok(); return s;
    }
  };
})();
