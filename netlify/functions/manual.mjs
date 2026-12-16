// 신입교육 매뉴얼 진행 기록 — 이름별로 '이해했어요' 체크와 퀴즈 통과 기록을 저장.
// 이름은 비밀번호가 아니라 그냥 저장 이름표(같은 이름을 넣으면 누구나 같은 기록을 이어서 봄).
// Netlify Blobs 'kkurogi-manual', key "u/<이름 SHA-256>" 한 사람당 JSON 하나.
// GET  /api/manual?name=<이름>                 → { name, done:{ "<단계>-<항목>":true }, quiz:{ <섹션>:{pass,best,passedAt} }, updatedAt } (없으면 done·quiz 빈 값)
// POST /api/manual { name, done, quiz }        → 통째로 저장 { ok, updatedAt }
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
    const name = cleanName(b.name);
    if (!name) return Response.json({ error: "이름을 입력해 주세요" }, { status: 400 });
    const updatedAt = new Date().toISOString();
    await store.setJSON(await keyOf(name), { name, done: cleanDone(b.done), quiz: cleanQuiz(b.quiz), updatedAt });
    return Response.json({ ok: true, updatedAt });
  } catch (e) { return Response.json({ error: e.message || "저장소 오류" }, { status: 500 }); }
};
export const config = { path: "/api/manual" };
