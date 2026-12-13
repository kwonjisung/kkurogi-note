// 관리자 확인 (개발자 모드 전용 기능) — Netlify 환경변수 ADMIN_CODE와 요청 헤더 x-admin-code가 같아야 함.
// 화면의 '007 10번 누르기'는 화면만 숨기는 것이라, 서버에서 한 번 더 확인한다.
export function isAdmin(req) {
  const want = (globalThis.Netlify?.env?.get?.("ADMIN_CODE") || process.env.ADMIN_CODE || "").trim();
  const got = (req.headers.get("x-admin-code") || "").trim();
  if (!want || !got || want.length !== got.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);   // 글자 비교 시간을 일정하게
  return d === 0;
}
export const denied = () => Response.json({ error: "관리자 코드가 필요해요", admin: true }, { status: 401 });
