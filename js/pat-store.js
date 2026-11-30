// 제품 PAT 저장 장치 — 화면 코드와 분리된 저장 계층.
// 서버(/api/pat, Netlify Blobs)에 누적 저장하고, 마지막으로 받은 목록은 이 기기에 캐시해 오프라인에서도 보이게 한다.
(function () {
  const CACHE = "kk_pat_cache", OLD_LOCAL = "kk_pat";
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  // 서버(netlify/functions/pat.mjs)와 같은 규칙: 제품번호는 숫자만 비교
  const digits = v => String(v || "").replace(/\D/g, "");
  const key = x => digits(x.no) ? "n:" + digits(x.no) : "m:" + (x.name || "").replace(/\s/g, "");
  let items = (ls.get(CACHE) || {}).items || [];
  let online = false;

  async function call(method, body) {
    const r = await fetch("/api/pat", {
      method, cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `저장소 오류 (${r.status})`);
    items = j.items || [];
    ls.set(CACHE, { items, at: Date.now() });
    online = true;
    return items;
  }

  window.PatStore = {
    key,
    list: () => items.slice(),
    isOnline: () => online,
    // 서버에서 최신 목록을 받는다. 처음이면 기존 기기 저장분과 seed 파일(data/pat.json)을 서버로 옮긴다.
    async load(seed) {
      try { await call("GET"); } catch (e) { online = false; throw e; }
      const old = ls.get(OLD_LOCAL) || [];
      const fresh = [...(items.length ? [] : seed || []), ...old].filter(x => x && (x.no || x.name));
      if (fresh.length) { await call("POST", { op: "upsert", items: fresh }); ls.del(OLD_LOCAL); }
      return items.slice();
    },
    upsert: list => call("POST", { op: "upsert", items: list }),
    setMemo: (k, memo) => call("POST", { op: "memo", key: k, memo }),
    remove: k => call("POST", { op: "delete", key: k }),
    exportJSON: () => JSON.stringify(items.map(({ no, name, pat, cat, memo, history, changedAt }) => ({ no, name, pat, cat, memo, ...(history && history.length ? { history, changedAt } : {}) })), null, 1)
  };
})();
