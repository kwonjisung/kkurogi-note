// 내 구글시트 저장 — 화면 코드와 분리된 저장 계층.
// 구글 로그인(Google Identity Services)으로 'drive.file' 권한만 받아서, 그 사람 드라이브에 '꾸러기 매출' 시트를 만들고 거기에만 쓴다.
// drive.file 권한은 이 앱이 만든 파일만 볼 수 있어서, 그 사람의 다른 드라이브 파일은 볼 수 없다.
// 시트 ID는 이 기기에만 저장(kk_gsheet). 로그인 앱 ID(클라이언트 ID)는 data/config.json 의 googleClientId.
(function () {
  const KEY = "kk_gsheet", SCOPE = "https://www.googleapis.com/auth/drive.file";
  const API = "https://sheets.googleapis.com/v4/spreadsheets";
  const DETAIL = "매출", DAILY = "일별 합계";
  const HEAD = ["날짜", "순번", "고객", "태그", "주소", "시간", "PAT(분)", "중량(kg)", "항목", "금액", "확인 필요", "저장 시각"];
  const HEAD2 = ["날짜", "오더 수", "확인 필요", "예상 매출", "저장 시각"];
  const ls = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} },
    del() { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
  let clientId = "", tokenClient = null, token = null, tokenExp = 0, gisP = null;

  const loadGis = () => gisP || (gisP = new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error("구글 로그인 화면을 불러오지 못했어요. 인터넷 연결을 확인하세요")); };
    document.head.appendChild(s);
  }));

  // 토큰 받기 (처음엔 구글 로그인·허용 창, 그다음부턴 대부분 창이 잠깐 떴다 사라짐). 1시간 유효.
  async function getToken(interactive) {
    if (token && Date.now() < tokenExp - 60000) return token;
    if (!clientId) throw new Error("구글 로그인 설정이 아직 없어요 (data/config.json의 googleClientId)");
    await loadGis();
    return new Promise((res, rej) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: SCOPE,
        callback: r => {
          if (r.error) return rej(new Error(r.error === "access_denied" ? "구글 허용을 취소했어요" : `구글 로그인 실패 (${r.error})`));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error("시트 저장 권한을 체크하지 않았어요. 다시 연결하고 체크해 주세요"));
          token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) || 3600) * 1000; res(token);
        },
        error_callback: e => rej(new Error(e && e.type === "popup_closed" ? "구글 로그인 창을 닫았어요" : e && e.type === "popup_failed_to_open" ? "팝업이 막혔어요. 브라우저에서 팝업을 허용해 주세요" : "구글 로그인에 실패했어요"))
      });
      const saved = ls.get();
      tokenClient.requestAccessToken({ prompt: interactive || !saved ? "consent" : "" });
    });
  }

  async function call(method, url, body) {
    const t = await getToken(false);
    const r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { token = null; throw Object.assign(new Error("구글 로그인이 만료됐어요. 다시 눌러 주세요"), { code: 401 }); }
    if (r.status === 404) throw Object.assign(new Error("연결된 시트를 찾을 수 없어요 (지웠거나 휴지통에 있음)"), { code: 404 });
    if (!r.ok) {
      const m = (j.error && j.error.message) || "";
      if (/has not been used|is disabled|SERVICE_DISABLED/i.test(m)) throw new Error("관리자 설정이 아직 덜 됐어요: Google Cloud에서 'Google Sheets API'를 사용 설정해야 해요. 켠 뒤 몇 분 지나서 다시 눌러 주세요");
      throw new Error(m || `시트 오류 (${r.status})`);
    }
    return j;
  }
  const q = n => `'${n.replace(/'/g, "''")}'`;

  async function create() {
    const j = await call("POST", API, {
      properties: { title: "꾸러기 매출", locale: "ko_KR", timeZone: "Asia/Seoul" },
      sheets: [
        { properties: { title: DETAIL, gridProperties: { frozenRowCount: 1 } }, data: [{ rowData: [{ values: HEAD.map(h => ({ userEnteredValue: { stringValue: h }, userEnteredFormat: { textFormat: { bold: true } } })) }] }] },
        { properties: { title: DAILY, gridProperties: { frozenRowCount: 1 } }, data: [{ rowData: [{ values: HEAD2.map(h => ({ userEnteredValue: { stringValue: h }, userEnteredFormat: { textFormat: { bold: true } } })) }] }] }
      ]
    });
    const v = { id: j.spreadsheetId, url: j.spreadsheetUrl, sheets: Object.fromEntries(j.sheets.map(s => [s.properties.title, s.properties.sheetId])) };
    ls.set(v); return v;
  }

  // 같은 날짜 줄을 지우고 새로 쓴다 (다시 저장해도 겹치지 않게)
  async function replaceDate(s, title, date, rows) {
    const col = await call("GET", `${API}/${s.id}/values/${encodeURIComponent(q(title) + "!A:A")}`);
    const vals = (col.values || []).map(r => String(r[0] || ""));
    const hit = []; vals.forEach((v, i) => { if (i > 0 && v === date) hit.push(i); });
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
      const rows = orders.map(o => [date, o.seq ?? "", o.name || "", (o.tags || []).join(", "), o.address || "", o.time || "", Number(o.pat) || 0, Number(o.weight) || "", o.items || "", o.sum, o.warn ? "확인 필요" : "", now]);
      const daily = [[date, orders.length, orders.filter(o => o.warn).length, total, now]];
      try {
        const replaced = await replaceDate(s, DETAIL, date, rows);
        await replaceDate(s, DAILY, date, daily);
        return { url: s.url, replaced: replaced > 0 };
      } catch (e) {
        if (e.code === 404) ls.del();
        throw e;
      }
    },
    open() { const s = ls.get(); if (s) window.open(s.url, "_blank", "noopener"); },
    unlink() {
      const s = ls.get(); ls.del();
      if (token && window.google && google.accounts && google.accounts.oauth2) try { google.accounts.oauth2.revoke(token, () => {}); } catch (e) {}
      token = null; return s;
    }
  };
})();
