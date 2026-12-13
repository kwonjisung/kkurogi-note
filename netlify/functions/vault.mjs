// 비밀키 매출 기록 — 폰에서 비밀키로 잠근(암호화한) 덩어리만 받아 Netlify Blobs에 보관한다.
// 서버는 비밀키도, 매출 내용(고객 이름·주소 등)도 모른다. id는 비밀키에서 만든 64자리 값이고 목록 조회는 없다.
// GET  /api/vault?id=<64hex>            → { blob, etag } | 404
// PUT  /api/vault { id, blob, etag }     → { etag }  (etag가 다르면 409 — 다른 기기가 먼저 저장함)
// PUT 때 kind: "rec"(복구 코드 열쇠 상자) | "moved"(비밀키가 바뀌어 옮겨 감 표시) — 목록 구분용 메타데이터
// GET  /api/vault?list=1                → { items:[{ tag(앞 8자리), size, created, updated }] }  개발자 모드용 목록.
//      전체 id·암호문은 주지 않음 → 목록으로는 기록을 열거나 받을 수 없음. 비밀키 자체는 어디에도 없음
import { getStore } from "@netlify/blobs";
import { isAdmin, denied } from "../shared/admin.mjs";   // 목록(?list=1)은 관리자 코드 필요

const okId = id => /^[0-9a-f]{64}$/.test(id || "");
const MAXB = 5_500_000; // 암호문 최대 약 5.5MB — Netlify 함수는 한 번에 6MB까지만 주고받음 (압축하면 3년치가 1MB 안팎)

export default async (req) => {
  const store = getStore("kkurogi-vault");
  const nc = { "Cache-Control": "no-store" };
  try {
    if (req.method === "GET" && new URL(req.url).searchParams.get("list")) {
      if (!isAdmin(req)) return denied();
      const { blobs } = await store.list(); const items = [];
      for (const b of blobs.slice(0, 300)) {
        const r = await store.getWithMetadata(b.key, { type: "text" }).catch(() => null); if (!r) continue;
        const md = r.metadata || {};
        if (r.data === "moved" || md.kind === "moved") continue;
        items.push({ tag: b.key.slice(0, 8), kind: md.kind === "rec" ? "rec" : "vault", size: r.data.length, created: md.created || null, updated: md.updated || null });
      }
      items.sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")));
      return Response.json({ items }, { headers: nc });
    }
    if (req.method === "GET") {
      const id = new URL(req.url).searchParams.get("id");
      if (!okId(id)) return Response.json({ error: "잘못된 요청" }, { status: 400 });
      const r = await store.getWithMetadata(id, { type: "text" });
      if (!r) return Response.json({ error: "없음" }, { status: 404, headers: nc });
      return Response.json({ blob: r.data, etag: r.etag }, { headers: nc });
    }
    if (req.method === "PUT") {
      const b = await req.json().catch(() => ({}));
      if (!okId(b.id) || typeof b.blob !== "string" || !b.blob) return Response.json({ error: "잘못된 요청" }, { status: 400 });
      if (b.blob.length > MAXB) return Response.json({ error: "기록이 너무 커져서 저장할 수 없어요. 엑셀 파일로 받아 두고 오래된 날짜를 🗑️ 삭제해 주세요", tooBig: true }, { status: 413 });
      const now = new Date().toISOString();
      let created = now; if (b.etag) { const old = await store.getMetadata(b.id).catch(() => null); created = (old && old.metadata && old.metadata.created) || null; }
      const opt = { ...(b.etag ? { onlyIfMatch: b.etag } : { onlyIfNew: true }), metadata: { created, updated: now, ...(b.kind === "rec" || b.kind === "moved" ? { kind: b.kind } : {}) } };
      const res = await store.set(b.id, b.blob, opt);
      if (res && res.modified === false) return Response.json({ error: "다른 기기에서 먼저 저장했어요" }, { status: 409 });
      return Response.json({ etag: res && res.etag });
    }
    return Response.json({ error: "GET 또는 PUT만 가능해요" }, { status: 405 });
  } catch (e) {
    return Response.json({ error: e.message || "저장소 오류" }, { status: 500 });
  }
};

export const config = { path: "/api/vault" };
