// 캡처 1장(또는 조각)을 Gemini로 읽어 JSON으로 돌려주는 Netlify Edge Function.
// 일반 함수의 10초 제한(504)을 피하려고 엣지에서 실행 — AI 응답을 기다리는 시간은 CPU 제한에 들어가지 않음.
// Netlify 환경변수: GEMINI_API_KEY (필수), GEMINI_MODEL (선택, 기본 gemini-3.5-flash-lite)
const ROUTING = `이 이미지는 이케아 배송 앱 '최적라우팅' 화면 캡처다. 오더 카드를 위에서부터 모두 읽어 JSON으로만 답하라.
각 카드 구성: 왼쪽 위 순번 숫자, 고객 이름 뒤 괄호 안 "(N분)" = 조립시간 PAT, 주소, 태그 배지(배송, 설치, 서비스, 비대면, 반품(E1), 회수 등), 시간대, "중량 X kg", "부피 X m³".
규칙:
- pat: 이름 뒤 괄호 숫자(분). 없으면 0.
- weight: "중량" 뒤 kg 숫자. 없으면 null.
- cbm: "부피" 뒤 m³ 숫자(소수). 없으면 null.
- tags: 카드의 배지 글자를 그대로 배열로.
- fixed: 카드 왼쪽 동그라미에 '시간 지정'이라고 쓰여 있으면 그 아래 시간 범위(예: "14-17", "8-11")를 문자열로. DW·1TW·2TW 등 다른 표시면 null.
- 이미지는 긴 화면의 일부 조각일 수 있다. 위/아래 끝에서 잘려 순번·이름·중량 중 하나라도 안 보이는 카드는 partial을 true로.
- 추측하지 말고 보이는 값만. 읽기 애매한 숫자는 가장 가능성 높은 값을 넣고 unsure를 true로.
형식: {"orders":[{"seq":1,"name":"홍길동","pat":0,"tags":["배송"],"weight":55.1,"cbm":0.42,"address":"서울 양천구 ...","time":"09:00-11:00","fixed":null,"partial":false,"unsure":false}]}`;

const PRODUCTS = `이 이미지는 이케아 배송 앱의 '상품정보' 화면 캡처다(가구 조립 서비스, 상품명·PAT·수량 표). JSON으로만 답하라.
각 상품 행: 제품번호(예: 303.629.19), 상품명(영문+한글, 줄바꿈이 있으면 이어 붙임), PAT(1개당 조립 분), 수량.
- 주문번호만 있는 행(예: 235466091)은 상품이 아니므로 빼라.
- 이미지 맨 위부터 맨 아래 끝까지 모든 상품 행을 빠짐없이 읽어라. 중간에 주문번호 줄·제목·구분선·빈 칸·다른 묶음(배송/조립 구분, 추가 상품 등)이 나와서 목록이 끊겨 보여도 멈추지 말고, 그 아래쪽 상품까지 모두 넣어라.
- 이미지 아래 끝에 잘려서 일부만 보이는 행도 보이는 만큼 넣고 unsure를 true로.
- category: 상품명을 보고 다음 중 하나로 분류하라: 선반·수납장, 서랍장, 옷장, 침대, 매트리스, 책상, 의자, 소파, 식탁·테이블, TV장, 신발장, 주방·수납, 수납 인서트, 거울, 조명, 기타.
- totalQty: 화면 위 '총 상품갯수' 숫자, totalPat: 그 옆 'N 분'의 숫자. 안 보이면 null.
- 보이는 값만. 읽기 애매하면 unsure를 true로.
형식: {"totalQty":17,"totalPat":188,"items":[{"no":"303.629.19","name":"KALLAX 칼락스 선반유닛 182×182 화이트스테인 참나무무늬","pat":39,"qty":1,"category":"선반·수납장","unsure":false}]}`;

// ── 남용 막기 ── ① 우리 사이트 화면에서 온 요청만(Origin/Referer 주소가 이 사이트와 같아야)
//              ② 하루 횟수 제한: 접속 주소(IP)마다 IP_DAY번, 사이트 전체 ALL_DAY번 (IP는 해시로만 셈, 저장 안 함)
import { getStore } from "@netlify/blobs";
const IP_DAY = 300, ALL_DAY = 3000;
const sameSite = (req) => { const host = new URL(req.url).host, ok = s => { try { return new URL(s).host === host; } catch { return false; } };
  const o = req.headers.get("origin"); return o ? ok(o) : ok(req.headers.get("referer") || ""); };
async function overLimit(ip) {
  try {
    const st = getStore("kkurogi-ratelimit"), day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kk-rl:" + day + ":" + (ip || "?"))))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
    const bump = async k => { const n = Number(await st.get(k)) || 0; await st.set(k, String(n + 1)); return n + 1; };
    const [mine, all] = await Promise.all([bump(`ai/${day}/${h}`), bump(`ai/${day}/_all`)]);
    return mine > IP_DAY ? "이 기기(인터넷 주소)의 오늘 읽기 횟수를 다 썼어요. 내일 다시 해 주세요" : all > ALL_DAY ? "오늘 전체 읽기 횟수를 다 썼어요. 내일 다시 해 주세요" : "";
  } catch { return ""; }   // 세는 저장소가 잠깐 안 되면 막지 않음
}

export default async (req, context) => {
  if (req.method !== "POST") return Response.json({ error: "POST only" }, { status: 405 });
  if (!sameSite(req)) return Response.json({ error: "꾸러기 수첩 화면에서만 쓸 수 있어요" }, { status: 403 });
  const lim = await overLimit(context?.ip); if (lim) return Response.json({ error: lim, limit: true }, { status: 429 });
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) return Response.json({ error: "GEMINI_API_KEY가 설정되지 않았어요" }, { status: 500 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "잘못된 요청" }, { status: 400 }); }
  const img = String(body.image || "");
  const mime = /^image\/(jpeg|png|webp)$/.test(body.mime) ? body.mime : "image/jpeg";
  if (!img || img.length > 5_500_000) return Response.json({ error: "이미지가 없거나 너무 커요" }, { status: 400 });
  const mode = body.mode === "products" ? "products" : "routing";
  // 503(혼잡)·429(한도)·500이면 잠깐 쉬었다 다시, 그래도 안 되면 다음 모델로 넘어간다.
  const first = Netlify.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
  const models = [...new Set([first, "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"])];
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: mode === "products" ? PRODUCTS : ROUTING }, { inlineData: { mimeType: mime, data: img } }] }],
    generationConfig: { responseMimeType: "application/json" }
  });
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  let r = null, lastStatus = 0, lastText = "";
  outer: for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: payload
      });
      if (r.ok) break outer;
      lastStatus = r.status; lastText = await r.text().catch(() => "");
      if (r.status === 404) continue outer;            // 이 모델이 없으면 다음 모델
      if (![429, 500, 503].includes(r.status)) break outer; // 키 오류 등은 바로 알림
      await sleep(attempt === 0 ? 1200 : 2500);
    }
  }
  if (!r || !r.ok) {
    const hint = lastStatus === 400 && /API key|API_KEY/i.test(lastText) ? " — API 키를 확인하세요"
      : lastStatus === 404 ? " — 모델 이름(GEMINI_MODEL)을 확인하세요"
      : lastStatus === 429 ? " — 사용량 한도에 걸렸어요. 잠시 후 다시 시도하세요"
      : lastStatus === 503 ? " — Gemini가 지금 붐벼요. 잠시 후 다시 시도하세요" : "";
    return Response.json({ error: `AI 응답 오류 (${lastStatus})${hint}` }, { status: 502 });
  }
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  let out;
  try { out = JSON.parse(text.replace(/^```json\s*|```$/g, "")); } catch { return Response.json({ error: "AI 결과를 읽지 못했어요" }, { status: 502 }); }
  if (mode === "products") {
    const items = (Array.isArray(out.items) ? out.items : []).map(o => ({
      no: String(o.no || "").replace(/[^0-9.]/g, "").slice(0, 12),
      name: String(o.name || "").slice(0, 80),
      pat: Math.max(0, Number(o.pat) || 0),
      qty: Math.max(0, Number(o.qty) || 0),
      category: String(o.category || "기타").slice(0, 12),
      unsure: !!o.unsure
    })).filter(o => o.name || o.no);
    const num = v => (v == null || v === '' || isNaN(+v)) ? null : Math.max(0, Math.round(+v));
    return Response.json({ items, totalPat: num(out.totalPat), totalQty: num(out.totalQty) });
  }
  const orders = (Array.isArray(out.orders) ? out.orders : []).map(o => ({
    seq: Number(o.seq) || null,
    name: String(o.name || "").slice(0, 40),
    pat: Math.max(0, Number(o.pat) || 0),
    tags: Array.isArray(o.tags) ? o.tags.map(t => String(t).slice(0, 12)).slice(0, 8) : [],
    weight: o.weight == null || o.weight === "" ? null : Number(o.weight) || null,
    cbm: o.cbm == null || o.cbm === "" ? null : Math.max(0, Number(o.cbm) || 0),
    address: String(o.address || "").slice(0, 120),
    time: String(o.time || "").slice(0, 20),
    fixed: o.fixed ? String(o.fixed).replace(/[^0-9:~\-]/g, "").slice(0, 11) || null : null,
    partial: !!o.partial,
    unsure: !!o.unsure
  }));
  return Response.json({ orders });
};

export const config = { path: "/api/read-capture" };
