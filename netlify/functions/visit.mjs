// 접속 기록 — 누가 몇 번 들어왔는지 전체 통계 (개발자 모드 '접속 통계'에서 봄)
// 개인정보는 저장하지 않는다: 기기마다 만든 무작위 번호(vid), 기기 종류, 브라우저 종류, 시각, 앱 버전만.
// 한 번 접속 = Blobs 키 하나 ("YYYY-MM-DD/HHMMSS-난수-vid-기기-브라우저-버전"), 값은 비워 두고 키 이름만 읽어서
// 동시에 여러 명이 들어와도 서로 덮어쓰지 않는다.
// POST /api/visit { vid, sid, v }   → 접속 기록 (기기·브라우저는 서버가 User-Agent로 판단). sid = 그 접속(창)의 무작위 번호
// POST /api/visit { vid, sid, a }   → 작업 기록 ("a/YYYY-MM-DD/HHMMSS-난수-vid-sid-작업코드"). 작업 코드만 남기고 내용은 안 남김
//   작업 코드 예: vpat(PAT 탭) psearch(PAT 검색) psave(PAT 저장) cread(매출 캡처 읽기) gsave(구글시트 저장) … — 이름표는 화면(index.html ACT)에 있음
// GET  /api/visit?days=30           → { days:[{date,visits,people}], recent:[{…, acts:[{t,a}]}], people, visits, actions:{코드:횟수} }
import { getStore } from "@netlify/blobs";
import { isAdmin, denied } from "../shared/admin.mjs";   // 통계 보기(GET)는 관리자 코드 필요

const kst = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString(); // 한국 시간 문자열
const safe = (s, n) => String(s || "").replace(/[^0-9A-Za-z.]/g, "").slice(0, n) || "x";
function device(ua) {
  if (/iPad/.test(ua)) return "iPad";
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Macintosh/.test(ua)) return "Mac";
  return "etc";
}
function browser(ua) {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/NAVER/i.test(ua)) return "naver";
  if (/SamsungBrowser/.test(ua)) return "samsung";
  if (/Edg\//.test(ua)) return "edge";
  if (/CriOS|Chrome\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  if (/Firefox|FxiOS/.test(ua)) return "firefox";
  return "etc";
}

export default async (req) => {
  const store = getStore("kkurogi-visits");
  try {
    if (req.method === "GET" && !isAdmin(req)) return denied();
    if (req.method === "POST") {
      const ua = req.headers.get("user-agent") || "";
      if (/bot|crawl|spider|headless|lighthouse/i.test(ua)) return Response.json({ ok: true, skip: true });
      const b = await req.json().catch(() => ({}));
      const t = kst(), day = t.slice(0, 10), hms = t.slice(11, 19).replace(/:/g, "");
      const rnd = Math.random().toString(36).slice(2, 6);
      if (b.a) {
        const a = String(b.a).replace(/[^a-z]/g, "").slice(0, 10);
        if (!a) return Response.json({ error: "작업 코드가 없어요" }, { status: 400 });
        await store.set(`a/${day}/${hms}-${rnd}-${safe(b.vid, 10)}-${safe(b.sid, 8)}-${a}`, "");
        return Response.json({ ok: true });
      }
      const key = `${day}/${hms}-${Math.random().toString(36).slice(2, 6)}-${safe(b.vid, 10)}-${device(ua)}-${browser(ua)}-${safe(b.v, 6)}-${safe(b.sid, 8)}`;
      await store.set(key, "");
      return Response.json({ ok: true });
    }
    if (req.method !== "GET") return Response.json({ error: "GET 또는 POST만 가능해요" }, { status: 405 });
    const n = Math.max(1, Math.min(90, Number(new URL(req.url).searchParams.get("days")) || 30));
    const dates = Array.from({ length: n }, (_, i) => kst(new Date(Date.now() - i * 864e5)).slice(0, 10));
    const ls = pre => store.list({ prefix: pre }).then(r => r.blobs.map(x => x.key)).catch(() => []);
    const [lists, alists] = await Promise.all([Promise.all(dates.map(d => ls(d + "/"))), Promise.all(dates.map(d => ls("a/" + d + "/")))]);
    // 작업 기록: 접속번호(sid)별로 모음
    const bySid = new Map(), actions = {}, actVid = new Map();
    for (const k of alists.flat()) {
      const [, d, rest] = k.split("/"), [hms, , vid, sid, a] = rest.split("-");
      if (!a) continue;
      const t = `${d} ${hms.slice(0, 2)}:${hms.slice(2, 4)}:${hms.slice(4, 6)}`;
      (bySid.get(sid) || bySid.set(sid, []).get(sid)).push({ t, a });
      actions[a] = (actions[a] || 0) + 1;
      actVid.set(vid, (actVid.get(vid) || 0) + 1);
    }
    for (const l of bySid.values()) l.sort((x, y) => (x.t < y.t ? -1 : 1));
    const all = [], days = [];
    lists.forEach((keys, i) => {
      const rows = keys.map(k => {
        const [d, rest] = k.split("/"), [hms, , vid, dev, br, v, sid] = rest.split("-");
        return { t: `${d} ${hms.slice(0, 2)}:${hms.slice(2, 4)}:${hms.slice(4, 6)}`, vid, dev, br, v, sid, acts: (sid && bySid.get(sid)) || [] };
      });
      all.push(...rows);
      days.push({ date: dates[i], visits: rows.length, people: new Set(rows.map(r => r.vid)).size });
    });
    all.sort((a, b) => (a.t < b.t ? 1 : -1));
    // 사람별 요약 (최근 접속 순)
    const per = new Map();
    for (const r of all) {
      const p = per.get(r.vid) || { vid: r.vid, visits: 0, last: r.t, first: r.t, dev: r.dev, br: r.br, v: r.v, days: new Set() };
      p.visits++; p.first = r.t; p.days.add(r.t.slice(0, 10)); per.set(r.vid, p);
    }
    const people = [...per.values()].map(p => ({ ...p, days: p.days.size, acts: actVid.get(p.vid) || 0 }));
    return Response.json({ days, recent: all.slice(0, 80), people, visits: all.length, actions },
      { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e.message || "저장소 오류" }, { status: 500 });
  }
};

export const config = { path: "/api/visit" };
