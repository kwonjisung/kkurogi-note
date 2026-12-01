// 바탕화면 바로가기(앱처럼 설치)용 최소 서비스 워커.
// 화면·데이터는 항상 최신을 받도록 아무것도 저장(캐시)하지 않고, 요청은 그대로 인터넷으로 보낸다.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
