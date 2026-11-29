# 꾸러기 수첩

꾸러기 모임 전용 업무 수첩 — 매출계산(최적라우팅 캡처), 제품 PAT(상품정보 캡처), 서비스 비용(계약서 별지 2).

## 데이터
- `data/fees.json` — 배송비·조립비·부가서비스·양중·서비스 확인 기준 (정적 파일)
- 제품 PAT — **공용 저장소(Netlify Blobs, store `kkurogi-pat`, key `pat`)에 누적 저장**
  - 서버: `netlify/functions/pat.mjs` → `/api/pat` (GET 목록, POST upsert·memo·delete, etag로 동시 저장 충돌 방지)
  - 화면 쪽 저장 계층: `js/pat-store.js` (`PatStore`) — 화면 코드는 저장 방식을 몰라도 됨
  - 배포를 다시 해도 데이터 유지, 모든 기기·모임원이 같은 목록
  - 같은 제품의 PAT가 바뀌면 저장 전에 알림 창으로 변경 여부를 묻고, 변경을 고른 제품만 새 값이 현재 PAT가 되고, 이전 값은 `history[{pat, until}]`에 기록 (화면에 변경 표시)
  - `data/pat.json` — 저장소가 비어 있을 때 한 번 넣는 초기값 겸 백업 파일 (사이트의 '백업' 메뉴에서 JSON 복사)

## 캡처 읽기 (Netlify Edge Function)
- `netlify/edge-functions/read-capture.js` → `/api/read-capture`
- 일반 함수의 10초 제한(504)을 피하려고 엣지 함수 사용, 긴 캡처는 브라우저에서 겹치게 잘라 동시에 보냄
- Netlify 환경변수 `GEMINI_API_KEY` 필수, `GEMINI_MODEL` 선택(기본 `gemini-3.5-flash-lite`)
- 키는 서버에만 있고 브라우저에는 보이지 않습니다.

## 배포
빌드 없는 정적 사이트 + 함수. Netlify에서 이 저장소를 연결하면 `netlify.toml` 설정대로 배포됩니다.
