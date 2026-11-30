// 제품 PAT 공용 저장소 — Netlify Blobs에 JSON 한 덩어리(key "pat")로 누적 저장한다.
// 배포를 다시 해도 데이터가 남고, 모든 기기·모임원이 같은 목록을 본다.
// GET  /api/pat                      → { items, updatedAt }
// POST /api/pat { op:"upsert", items } → 제품번호(없으면 이름) 기준 추가·갱신, 메모는 새 값이 비면 유지,
//                                       PAT가 바뀌면 이전 값은 history[{pat, until}]에 기록
// POST /api/pat { op:"memo", key, memo }
// POST /api/pat { op:"delete", key }
import { getStore } from "@netlify/blobs";

const KEY = "pat";
const MAX = 5000;
const clean = x => ({
  no: String(x.no || "").replace(/[^0-9.]/g, "").slice(0, 12),
  name: String(x.name || "").trim().slice(0, 100),
  pat: Math.max(0, Math.min(2000, Math.round(Number(x.pat) || 0))),
  cat: String(x.cat || "기타").trim().slice(0, 16),
  memo: String(x.memo || "").trim().slice(0, 300)
});
// 제품번호는 숫자만 비교 (303.629.19 / 30362919 / 303 629 19 를 같은 제품으로)
const digits = v => String(v || "").replace(/\D/g, "");
export const pkey = x => digits(x.no) ? "n:" + digits(x.no) : "m:" + (x.name || "").replace(/\s/g, "");

async function load(store) {
  const r = await store.getWithMetadata(KEY, { type: "json" });
  return r ? { doc: r.data || { items: [] }, etag: r.etag } : { doc: { items: [] }, etag: null };
}

// 동시에 두 명이 저장해도 덮어쓰지 않도록 etag가 같을 때만 쓰고, 다르면 다시 읽어 재적용한다.
async function update(store, fn) {
  for (let i = 0; i < 5; i++) {
    const { doc, etag } = await load(store);
    const items = fn(doc.items.slice());
    const next = { items: items.slice(0, MAX), updatedAt: new Date().toISOString() };
    const opt = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
    const res = await store.setJSON(KEY, next, opt);
    if (res?.modified !== false) return next;
  }
  throw new Error("다른 사람이 동시에 저장 중이에요. 다시 시도해 주세요");
}

export default async (req) => {
  const store = getStore("kkurogi-pat");
  try {
    if (req.method === "GET") {
      const { doc } = await load(store);
      return Response.json({ items: doc.items || [], updatedAt: doc.updatedAt || null }, { headers: { "Cache-Control": "no-store" } });
    }
    if (req.method !== "POST") return Response.json({ error: "GET 또는 POST만 가능해요" }, { status: 405 });
    const body = await req.json().catch(() => ({}));
    let out;
    if (body.op === "upsert") {
      const incoming = (Array.isArray(body.items) ? body.items : []).map(clean).filter(x => x.no || x.name).slice(0, 500);
      out = await update(store, items => {
        const idx = new Map(items.map((x, i) => [pkey(x), i]));
        for (const n of incoming) {
          const i = idx.get(pkey(n));
          if (i == null) { idx.set(pkey(n), items.length); items.push({ ...n, addedAt: new Date().toISOString() }); }
          else {
            const ex = items[i], now = new Date().toISOString();
            // PAT가 바뀌면 이전 값을 history에 남긴다 (최근 30건).
            const changed = ex.pat !== n.pat;
            const history = changed ? [...(ex.history || []), { pat: ex.pat, until: now }].slice(-30) : (ex.history || []);
            items[i] = { ...ex, ...n, memo: n.memo || ex.memo || "", history, updatedAt: now, ...(changed ? { changedAt: now } : {}) };
          }
        }
        return items;
      });
    } else if (body.op === "memo") {
      const memo = String(body.memo || "").trim().slice(0, 300);
      out = await update(store, items => items.map(x => pkey(x) === body.key ? { ...x, memo } : x));
    } else if (body.op === "delete") {
      out = await update(store, items => items.filter(x => pkey(x) !== body.key));
    } else {
      return Response.json({ error: "알 수 없는 요청" }, { status: 400 });
    }
    return Response.json(out);
  } catch (e) {
    return Response.json({ error: e.message || "저장소 오류" }, { status: 500 });
  }
};

export const config = { path: "/api/pat" };
