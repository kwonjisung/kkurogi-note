/* 내 폰에 매출 저장 — 이 기기 브라우저 저장소(IndexedDB)에 날짜별로 쌓는다. 로그인·인터넷 필요 없음.
   같은 날짜로 다시 저장하면 그날 내용을 새로 바꾼다 (구글시트 저장과 같은 방식).
   필요할 때 '엑셀 파일로 받기'로 전체 기록을 엑셀 파일 하나(일별 합계·월별 합계·매출 탭)로 내려받고,
   그 파일을 다시 올리면 기록을 되살린다. (휴대폰 웹은 이미 있는 파일을 덮어쓸 수 없어서 저장은 폰 안에 하고, 파일은 내보내기로)
   LocalSales.save(date, rows, total) → { replaced, month:{ym,days,sum} }
   LocalSales.read() → { daily:[{date,label,n,w,sum}], monthly:[{ym,days,n,w,sum,avg}] }  (GSheet.read와 같은 모양) */
(() => {
  const DB = "kkurogi-sales", ST = "days";
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "date" });
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(new Error("이 기기 저장소를 열 수 없어요 (사생활 보호 모드인지 확인해 주세요)")); };
  }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => {
    const t = d.transaction(ST, mode), s = t.objectStore(ST); let out; const r = fn(s);
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(new Error("이 기기에 저장하지 못했어요 (저장 공간을 확인해 주세요)"));
  }); };
  const all = () => tx("readonly", s => s.getAll()).then(a => (a || []).sort((x, y) => x.date.localeCompare(y.date)));
  const dayName = d => "일월화수목금토"[new Date(d + "T00:00").getDay()];
  const label = d => `${d} (${dayName(d)})`;
  const summarize = days => {
    const daily = days.map(d => ({ date: d.date, label: label(d.date), n: d.n, w: d.w, sum: d.sum }));
    const by = new Map();
    daily.forEach(r => { const m = r.date.slice(0, 7), o = by.get(m) || { ym: m, days: 0, n: 0, w: 0, sum: 0 }; o.days++; o.n += r.n; o.w += r.w; o.sum += r.sum; by.set(m, o); });
    const monthly = [...by.values()].sort((a, b) => a.ym.localeCompare(b.ym)).map(o => ({ ...o, avg: Math.round(o.sum / Math.max(1, o.days)) }));
    return { daily, monthly };
  };
  const pickRow = o => ({ seq: o.seq ?? "", name: o.name || "", tags: (o.tags || []).join(", "), address: o.address || "", time: o.time || "", pat: Number(o.pat) || 0, weight: Number(o.weight) || "", items: o.items || "", sum: o.sum, warn: !!o.warn });
  // 브라우저가 저장소를 함부로 비우지 않게 '계속 보관'을 한 번 요청 (지원하는 기기만)
  const persist = () => { try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {} };
  let xp = null;
  const xlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : xp || (xp = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "js/vendor/xlsx.mini.min.js";
    s.onload = () => ok(window.XLSX); s.onerror = () => { xp = null; no(new Error("엑셀 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요")); };
    document.head.appendChild(s);
  }));
  const HEAD = ["날짜", "순번", "이름", "구분", "주소", "시간", "PAT(분)", "중량(kg)", "내역", "금액", "확인", "저장 시각"];

  window.LocalSales = {
    async save(date, orders, total) {
      const ex = await tx("readonly", s => s.get(date));
      const rec = { date, n: orders.length, w: orders.filter(o => o.warn).length, sum: total, orders: orders.map(pickRow), savedAt: new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) };
      await tx("readwrite", s => s.put(rec)); persist();
      const m = summarize(await all()).monthly.find(x => x.ym === date.slice(0, 7));
      return { replaced: !!ex, month: m ? { ym: m.ym, days: m.days, sum: m.sum } : null };
    },
    async read() { return summarize(await all()); },
    async count() { try { return await tx("readonly", s => s.count()); } catch (e) { return 0; } },
    async remove(date) { await tx("readwrite", s => s.delete(date)); },
    // 전체 기록 → 엑셀 파일 하나 (일별 합계 / 월별 합계 / 매출)
    async exportXlsx() {
      const X = await xlsx(), days = await all();
      if (!days.length) throw new Error("폰에 저장된 매출이 없어요");
      const { daily, monthly } = summarize(days);
      const wb = X.utils.book_new();
      const add = (name, aoa, cols) => { const ws = X.utils.aoa_to_sheet(aoa); ws["!cols"] = cols.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, name); };
      add("일별 합계", [["날짜", "오더", "확인 필요", "매출"], ...daily.slice().reverse().map(r => [r.label, r.n, r.w, r.sum])], [17, 6, 9, 12]);
      add("월별 합계", [["월", "근무일", "오더", "매출", "하루 평균"], ...monthly.slice().reverse().map(m => [m.ym, m.days, m.n, m.sum, m.avg])], [9, 7, 6, 12, 11]);
      add("매출", [HEAD, ...days.slice().reverse().flatMap(d => d.orders.map(o => [label(d.date), o.seq, o.name, o.tags, o.address, o.time, o.pat, o.weight, o.items, o.sum, o.warn ? "확인 필요" : "", d.savedAt]))], [17, 5, 8, 10, 28, 9, 7, 8, 40, 10, 9, 19]);
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
      const name = `꾸러기매출_${today}.xlsx`;
      const blob = new Blob([X.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      return { blob, name, days: days.length };
    },
    // 내보낸 엑셀(매출 탭)을 다시 읽어 기록 되살리기 — 같은 날짜는 파일 내용으로 바꾼다
    async importXlsx(file) {
      const X = await xlsx(), wb = X.read(await file.arrayBuffer(), { type: "array" });
      const ws = wb.Sheets["매출"]; if (!ws) throw new Error("꾸러기 수첩에서 받은 엑셀 파일이 아니에요 ('매출' 탭이 없어요)");
      const rows = X.utils.sheet_to_json(ws, { header: 1, raw: true }).slice(1).filter(r => /^\d{4}-\d{2}-\d{2}/.test(String(r[0] || "")));
      const by = new Map();
      for (const r of rows) {
        const d = String(r[0]).slice(0, 10), o = { seq: r[1] ?? "", name: r[2] || "", tags: r[3] || "", address: r[4] || "", time: r[5] || "", pat: +r[6] || 0, weight: +r[7] || "", items: r[8] || "", sum: +r[9] || 0, warn: !!r[10] };
        const x = by.get(d) || { date: d, orders: [], savedAt: r[11] || "" }; x.orders.push(o); by.set(d, x);
      }
      if (!by.size) throw new Error("파일에 매출 기록이 없어요");
      const recs = [...by.values()].map(x => ({ ...x, n: x.orders.length, w: x.orders.filter(o => o.warn).length, sum: x.orders.reduce((t, o) => t + o.sum, 0) }));
      await tx("readwrite", s => { recs.forEach(r => s.put(r)); return null; }); persist();
      return { days: recs.length, orders: rows.length };
    }
  };
})();
