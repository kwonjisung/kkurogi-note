# 꾸러기 수첩

꾸러기 모임 전용 업무 수첩 — 매출계산(최적라우팅 캡처), 제품 PAT(상품정보 캡처), 서비스 비용(계약서 별지 2).

## 데이터 파일
- `data/fees.json` — 배송비·조립비·부가서비스·양중·서비스 확인 기준
- `data/pat.json` — 제품별 PAT 목록 (`no`, `name`, `pat`, `cat`, `memo`)

사이트에서 추가·수정한 PAT는 그 기기에만 저장됩니다. "데이터 파일로 옮기기"에서 복사해 `data/pat.json`에 붙여 넣고 커밋하면 모두에게 보입니다.

## 캡처 읽기 (Netlify Edge Function)
- `netlify/edge-functions/read-capture.js` → `/api/read-capture`
- 일반 함수의 10초 제한(504)을 피하려고 엣지 함수 사용, 긴 캡처는 브라우저에서 겹치게 잘라 동시에 보냄
- Netlify 환경변수 `GEMINI_API_KEY` 필수, `GEMINI_MODEL` 선택(기본 `gemini-3.5-flash-lite`)
- 키는 서버에만 있고 브라우저에는 보이지 않습니다.

## 배포
빌드 없는 정적 사이트 + 함수. Netlify에서 이 저장소를 연결하면 `netlify.toml` 설정대로 배포됩니다.
