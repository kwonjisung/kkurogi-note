// 확정 휴무 공용 달력 — 휴무신청서를 이미지/PDF로 저장(또는 카톡 공유)하면 '확정'으로 보고 여기 올림. 모임원 모두 같은 달력을 봄.
// Netlify Blobs 'kkurogi-dayoff'의 JSON 한 덩어리(key "index"). 기기 번호(vid)는 SHA-256으로만 남겨 '내 휴무'만 취소 가능.
// GET  /api/dayoff?me=<vid>              → { items:[{id,name,dates:[YYYY-MM-DD],ts,mine}] }
// POST /api/dayoff { op:"add", vid, name, dates }   같은 기기·같은 이름에 날짜가 겹치는 기록이 있으면 새 날짜로 바꿈(다시 저장한 경우)
// POST /api/dayoff { op:"del", vid, id }             올린 기기만
import { getStore } from "@netlify/blobs";

const KEY = "index";
const txt = (v, n) => String(v || "").replace(/[\r\n]/g, " ").trim().slice(0, n);
const okDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
async function hash(v) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kkurogi-dayoff:" + v)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32); }
async function load(store) { const r = await store.getWithMetadata(KEY, { type: "json" }); return r ? { items: (r.data && r.data.items) || [], etag: r.etag } : { items: [], etag: null }; }
// 지난 지 120일 넘은 휴무는 정리
const fresh = items => { const cut = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10); return items.filter(t => t.dates[t.dates.length - 1] >= cut); };
async function update(store, fn) {
  for (let i = 0; i < 5; i++) {
    const { items, etag } = await load(store); const out = fn(fresh(items));
    const res = await store.setJSON(KEY, { items: out.items.slice(-3000), updatedAt: new Date().toISOString() }, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (res?.modified !== false) return out;
  }
  throw new Error("다른 사람이 동시에 저장 중이에요. 다시 시도해 주세요");
}
const view = (t, me) => ({ id: t.id, name: t.name, dates: t.dates, ts: t.ts, mine: !!me && t.owner === me });

export default async (req) => {
  const store = getStore("kkurogi-dayoff"), u = new URL(req.url);
  try {
    if (req.method === "GET") {
      const me = u.searchParams.get("me") ? await hash(u.searchParams.get("me")) : "";
      const { items } = await load(store);
      return Response.json({ items: fresh(items).map(t => view(t, me)) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
    const b = await req.json().catch(() => ({}));
    if (!b.vid || String(b.vid).length < 8) return Response.json({ error: "기기 정보가 없어요" }, { status: 400 });
    const me = await hash(String(b.vid));
    if (b.op === "add") {
      const name = txt(b.name, 20), dates = [...new Set((Array.isArray(b.dates) ? b.dates : []).filter(okDate))].sort().slice(0, 62);
      if (!name || !dates.length) return Response.json({ error: "이름과 날짜가 필요해요" }, { status: 400 });
      let out = null;
      await update(store, items => {
        const key = dates.join(",");
        const same = items.find(t => t.name === name && t.dates.join(",") === key);
        if (same) { out = same; return { items }; }
        const old = items.find(t => t.owner === me && t.name === name && t.dates.some(d => dates.includes(d)));
        if (old) { Object.assign(old, { dates, ts: new Date().toISOString() }); out = old; return { items }; }
        out = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, dates, ts: new Date().toISOString(), owner: me };
        items.push(out); return { items };
      });
      return Response.json({ item: view(out, me) });
    }
    if (b.op === "del") {
      let ok = false;
      await update(store, items => { const i = items.findIndex(t => t.id === b.id && t.owner === me); if (i >= 0) { items.splice(i, 1); ok = true; } return { items }; });
      return ok ? Response.json({ ok: true }) : Response.json({ error: "내가 올린 휴무만 취소할 수 있어요" }, { status: 403 });
    }
    return Response.json({ error: "알 수 없는 요청" }, { status: 400 });
  } catch (e) { return Response.json({ error: e.message || "서버 오류" }, { status: 500 }); }
};
export const config = { path: "/api/dayoff" };
