// 조립 Tip 공용 게시판 — 글 목록은 Netlify Blobs 'kkurogi-tips'의 JSON 한 덩어리(key "index"), 사진은 'img/<글id>-<n>' 따로 저장.
// 글쓴이 확인: 기기마다 있는 무작위 번호(vid)를 서버에서 SHA-256으로 바꿔 저장 → 같은 기기에서만 삭제 가능. 번호 자체는 남기지 않음.
// GET  /api/tips?me=<vid>        → { items:[{id,title,body,pno,pname,author,ts,photos,likes,liked,mine}] }
// GET  /api/tips?img=<key>       → 사진(jpeg)
// POST /api/tips { op:"add", title, body, prods:[{no,name}] (여러 제품에 같은 팁, 최대 30개 — 옛 방식 pno·pname도 받음), author, vid, photos:[base64 jpeg ≤5] }
// POST /api/tips { op:"like", id, vid }    (같은 기기는 한 번만, 다시 누르면 취소)
// POST /api/tips { op:"edit", id, vid, title, body, pno, pname, author(고친 사람), keep:[기존 사진 key], photos:[새 사진 base64] }
//      → 위키처럼 누구나 고칠 수 있음. 고치기 전 내용은 history(최근 30개)에 남겨 되돌릴 수 있음
// POST /api/tips { op:"del", id, vid }   (글 삭제는 처음 쓴 기기만)
import { getStore } from "@netlify/blobs";

const KEY = "index", MAX = 2000;
const digits = v => String(v || "").replace(/\D/g, "");
const txt = (v, n) => String(v || "").replace(/\r/g, "").trim().slice(0, n);
async function hash(v) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kkurogi-tips:" + v)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32); }
async function load(store) { const r = await store.getWithMetadata(KEY, { type: "json" }); return r ? { items: (r.data && r.data.items) || [], etag: r.etag } : { items: [], etag: null }; }
async function update(store, fn) {
  for (let i = 0; i < 5; i++) {
    const { items, etag } = await load(store); const out = fn(items.slice());
    const res = await store.setJSON(KEY, { items: out.items.slice(0, MAX), updatedAt: new Date().toISOString() }, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (res?.modified !== false) return out;
  }
  throw new Error("다른 사람이 동시에 저장 중이에요. 다시 시도해 주세요");
}
// 적용 제품 목록: prods가 있으면 그것, 없으면 옛 글의 pno·pname 하나. 같은 제품번호(또는 이름)는 한 번만, 최대 30개
const prodsIn = b => { const seen = new Set(), out = [];
  const src = Array.isArray(b.prods) && b.prods.length ? b.prods : (b.pno || b.pname ? [{ no: b.pno, name: b.pname }] : []);
  for (const p of src) { const no = digits(p && p.no).slice(0, 12), name = txt(p && p.name, 100), k = no || name; if (!k || seen.has(k)) continue; seen.add(k); out.push({ no, name }); if (out.length >= 30) break; }
  return out; };
const prodsOf = t => t.prods && t.prods.length ? t.prods : (t.pno || t.pname ? [{ no: t.pno || "", name: t.pname || "" }] : []);
const withProds = (t, prods) => Object.assign(t, { prods, pno: prods[0] ? prods[0].no : "", pname: prods[0] ? prods[0].name : "" });
const view = (t, me) => ({ id: t.id, title: t.title, body: t.body, prods: prodsOf(t), pno: t.pno, pname: t.pname, author: t.author, ts: t.ts, photos: t.photos || [], likes: (t.likedBy || []).length, liked: !!me && (t.likedBy || []).includes(me), mine: !!me && t.owner === me,
  edits: (t.history || []).length, editedAt: t.editedAt || null, lastBy: t.lastBy || null, history: (t.history || []).slice(-30) });
const MAXP = 5;
async function putPhotos(store, id, list, start) { const keys = []; for (let i = 0; i < list.length; i++) { const bin = Uint8Array.from(atob(list[i].replace(/^data:image\/\w+;base64,/, '')), c => c.charCodeAt(0)); const k = `img/${id}-${start + i}`; await store.set(k, bin); keys.push(k); } return keys; }

export default async (req) => {
  const store = getStore("kkurogi-tips"), u = new URL(req.url);
  try {
    if (req.method === "GET") {
      const img = u.searchParams.get("img");
      if (img) {
        if (!/^img\/[a-z0-9]+-\d+$/.test(img)) return new Response("bad", { status: 400 });
        const b = await store.get(img, { type: "arrayBuffer" }); if (!b) return new Response("없음", { status: 404 });
        return new Response(b, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
      }
      const me = u.searchParams.get("me") ? await hash(u.searchParams.get("me")) : "";
      const { items } = await load(store);
      return Response.json({ items: items.map(t => view(t, me)) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (req.method !== "POST") return Response.json({ error: "GET 또는 POST만 가능해요" }, { status: 405 });
    const b = await req.json().catch(() => ({}));
    if (!b.vid || String(b.vid).length < 4) return Response.json({ error: "기기 정보가 없어요" }, { status: 400 });
    const me = await hash(b.vid);
    if (b.op === "add") {
      const title = txt(b.title, 80), body = txt(b.body, 3000);
      if (!title || !body) return Response.json({ error: "제목과 내용을 적어 주세요" }, { status: 400 });
      const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, MAXP).filter(p => typeof p === "string" && p.length < 2_000_000);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), keys = [];
      for (let i = 0; i < photos.length; i++) { const bin = Uint8Array.from(atob(photos[i].replace(/^data:image\/\w+;base64,/, "")), c => c.charCodeAt(0)); const k = `img/${id}-${i}`; await store.set(k, bin); keys.push(k); }
      const t = { id, title, body, author: txt(b.author, 20) || "익명", ts: new Date().toISOString(), photos: keys, owner: me, likedBy: [] }; withProds(t, prodsIn(b));
      await update(store, items => ({ items: [t, ...items] }));
      return Response.json({ item: view(t, me) });
    }
    if (b.op === "edit") {
      const title = txt(b.title, 80), body = txt(b.body, 3000);
      if (!title || !body) return Response.json({ error: "제목과 내용을 적어 주세요" }, { status: 400 });
      const { items: cur } = await load(store); const t0 = cur.find(x => x.id === b.id); if (!t0) return Response.json({ error: "글이 없어요" }, { status: 404 });
      const keep = (Array.isArray(b.keep) ? b.keep : []).filter(k => typeof k === "string" && k.startsWith(`img/${b.id}-`));
      const fresh = (Array.isArray(b.photos) ? b.photos : []).filter(p => typeof p === "string" && p.length < 2_000_000).slice(0, Math.max(0, MAXP - keep.length));
      const next = (t0.photoSeq || (t0.photos || []).length) ; const added = await putPhotos(store, b.id, fresh, next + 1);
      let out = null;
      await update(store, items => { const t = items.find(x => x.id === b.id); if (t) {
          (t.history || (t.history = [])).push({ title: t.title, body: t.body, prods: prodsOf(t), pno: t.pno, pname: t.pname, photos: t.photos || [], by: t.lastBy || t.author, ts: t.editedAt || t.ts });
          if (t.history.length > 30) t.history.splice(0, t.history.length - 30);
          withProds(t, prodsIn(b)); Object.assign(t, { title, body, photos: [...keep, ...added].slice(0, MAXP), photoSeq: next + 1 + added.length, editedAt: new Date().toISOString(), lastBy: txt(b.author, 20) || "익명" });
          out = view(t, me); } return { items }; });
      return Response.json({ item: out });
    }
    if (b.op === "like") {
      let out = null;
      await update(store, items => { const t = items.find(x => x.id === b.id); if (t) { const l = t.likedBy || (t.likedBy = []); const i = l.indexOf(me); i < 0 ? l.push(me) : l.splice(i, 1); out = view(t, me); } return { items }; });
      return out ? Response.json({ item: out }) : Response.json({ error: "글이 없어요" }, { status: 404 });
    }
    if (b.op === "del") {
      let gone = null;
      await update(store, items => { const i = items.findIndex(x => x.id === b.id); if (i >= 0 && items[i].owner === me) gone = items.splice(i, 1)[0]; return { items }; });
      if (!gone) return Response.json({ error: "내가 쓴 글만 지울 수 있어요" }, { status: 403 });
      const all = new Set([...(gone.photos || []), ...(gone.history || []).flatMap(h => h.photos || [])]);
      for (const k of all) await store.delete(k).catch(() => {});
      return Response.json({ ok: true });
    }
    return Response.json({ error: "알 수 없는 요청" }, { status: 400 });
  } catch (e) { return Response.json({ error: e.message || "저장소 오류" }, { status: 500 }); }
};
export const config = { path: "/api/tips" };
