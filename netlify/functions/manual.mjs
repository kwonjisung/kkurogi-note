// 신입교육 매뉴얼 진행 기록 — 이름별로 '이해했어요' 체크와 퀴즈 통과 기록을 저장.
// 이름은 비밀번호가 아니라 그냥 저장 이름표(같은 이름을 넣으면 누구나 같은 기록을 이어서 봄).
// Netlify Blobs 'kkurogi-manual', key "u/<이름 SHA-256>" 한 사람당 JSON 하나.
// GET  /api/manual?name=<이름>                 → { name, done:{ "<단계>-<항목>":true }, quiz:{ <섹션>:{pass,best,passedAt} }, updatedAt } (없으면 done·quiz 빈 값)
// POST /api/manual { name, done, quiz }        → 통째로 저장 { ok, updatedAt }  ('admin' 이름은 저장하지 않음)
// 관리자 (비밀번호: 환경변수 MANUAL_ADMIN_PW, 없으면 "admin")
// POST /api/manual { op:"admin-check", pw }      → { ok }
// POST /api/manual { op:"admin-list", pw }       → { users:[{name,done,quiz,updatedAt}] }
// POST /api/manual { op:"admin-del", pw, name }  → 그 사람 기록 삭제
import { getStore } from "@netlify/blobs";

const cleanName = v => String(v || "").replace(/[\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, 20);
async function keyOf(name) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kkurogi-manual:" + name.toLowerCase()));
  return "u/" + [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
function cleanDone(d) {
  const out = {}; if (!d || typeof d !== "object") return out;
  let n = 0;
  for (const k of Object.keys(d)) { if (/^\d{1,3}-\d{1,3}$/.test(k) && d[k] === true && n++ < 2000) out[k] = true; }
  return out;
}
function cleanQuiz(q) {
  const out = {}; if (!q || typeof q !== "object") return out;
  for (const k of Object.keys(q).slice(0, 30)) {
    if (!/^[a-z]{1,20}$/.test(k)) continue;
    const r = q[k] || {};
    out[k] = { pass: r.pass === true, best: Math.max(0, Math.min(100, Number(r.best) || 0)), passedAt: String(r.passedAt || "").slice(0, 20) || null };
  }
  return out;
}

function adminOk(pw) {
  const want = String(globalThis.Netlify?.env?.get?.("MANUAL_ADMIN_PW") || process.env.MANUAL_ADMIN_PW || "admin");
  const got = String(pw || "");
  if (got.length !== want.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return d === 0;
}

export default async (req) => {
  const store = getStore("kkurogi-manual"), u = new URL(req.url);
  try {
    if (req.method === "GET") {
      const name = cleanName(u.searchParams.get("name"));
      if (!name) return Response.json({ error: "이름을 입력해 주세요" }, { status: 400 });
      const r = await store.get(await keyOf(name), { type: "json" });
      return Response.json({ name, done: (r && r.done) || {}, quiz: (r && r.quiz) || {}, updatedAt: (r && r.updatedAt) || null }, { headers: { "Cache-Control": "no-store" } });
    }
    if (req.method !== "POST") return Response.json({ error: "GET 또는 POST만 가능해요" }, { status: 405 });
    const b = await req.json().catch(() => ({}));
    if (b.op === "admin-check" || b.op === "admin-list" || b.op === "admin-del") {
      if (!adminOk(b.pw)) return Response.json({ error: "관리자 비밀번호가 맞지 않아요" }, { status: 401 });
      if (b.op === "admin-check") return Response.json({ ok: true });
      if (b.op === "admin-del") {
        const n = cleanName(b.name); if (!n) return Response.json({ error: "이름이 없어요" }, { status: 400 });
        await store.delete(await keyOf(n)); return Response.json({ ok: true });
      }
      const { blobs } = await store.list({ prefix: "u/" });
      const users = [];
      for (const bl of blobs.slice(0, 500)) {
        const r = await store.get(bl.key, { type: "json" }).catch(() => null);
        if (r && r.name && r.name.toLowerCase() !== "admin") users.push({ name: r.name, done: r.done || {}, quiz: r.quiz || {}, updatedAt: r.updatedAt || null });
      }
      return Response.json({ users }, { headers: { "Cache-Control": "no-store" } });
    }
    const name = cleanName(b.name);
    if (name.toLowerCase() === "admin") return Response.json({ ok: true, skipped: true });
    if (!name) return Response.json({ error: "이름을 입력해 주세요" }, { status: 400 });
    const updatedAt = new Date().toISOString();
    await store.setJSON(await keyOf(name), { name, done: cleanDone(b.done), quiz: cleanQuiz(b.quiz), updatedAt });
    return Response.json({ ok: true, updatedAt });
  } catch (e) { return Response.json({ error: e.message || "저장소 오류" }, { status: 500 }); }
};
export const config = { path: "/api/manual" };
