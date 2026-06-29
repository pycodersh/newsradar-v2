const CACHE = 'newsradar-v1';

// 설치: 기본 파일 캐시
self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(clients.claim());
});

// 푸시 알림 수신 (서버에서 전송)
self.addEventListener('push', e => {
  if (!e.data) return;
  const data = e.data.json();

  e.waitUntil(
    self.registration.showNotification(data.title || 'NewsRadar', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'newsradar',
      renotify: true,
      data: { url: data.url || '/' },
      actions: [
        { action: 'open', title: '기사 보기' },
        { action: 'dismiss', title: '닫기' },
      ],
    })
  );

  // 뱃지 카운트 업데이트
  if (navigator.setAppBadge) {
    navigator.setAppBadge(data.badgeCount || 1).catch(() => {});
  }
});

// 알림 클릭 처리
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'dismiss') return;

  const articleUrl = e.notification.data?.url || '/';

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes(self.location.origin));
      if (existing) {
        // 열려있는 앱 창에 기사 URL 전달 후 포커스
        existing.postMessage({ type: 'open-article', url: articleUrl });
        return existing.focus();
      }
      // 앱이 닫혀있으면 기사 URL을 쿼리로 붙여서 열기
      return clients.openWindow(`/?article=${encodeURIComponent(articleUrl)}`);
    })
  );
});
