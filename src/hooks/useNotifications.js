import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

export function useNotifications(news) {
  const notifiedRef = useRef(new Set());
  const swRegRef = useRef(null);
  const [permission, setPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'denied'
  );

  // 서비스워커 등록 (권한 요청 없이)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').then(reg => {
      swRegRef.current = reg;
    }).catch(err => console.warn('SW registration failed:', err));
  }, []);

  // 사용자 클릭으로 호출: 권한 요청 + 푸시 구독
  const enablePush = async () => {
    // iOS Safari: PWA로 설치되지 않은 경우 푸시 불가
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isIOS && !isStandalone) return 'ios-browser';

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';

    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== 'granted') return result;

    try {
      const reg = swRegRef.current || await navigator.serviceWorker.ready;
      swRegRef.current = reg;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        let vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
        if (!vapidKey) {
          const { data } = await axios.get('/api/vapid-public-key');
          vapidKey = data.key;
        }
        const appKey = urlBase64ToUint8Array(vapidKey);
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appKey,
        });
        await axios.post('/api/subscribe', sub.toJSON());
      }
    } catch (err) {
      console.warn('Push subscribe failed:', err);
    }
    return 'granted';
  };

  // 포그라운드 알림 (앱 열려있을 때)
  useEffect(() => {
    for (const item of news) {
      if (!item.isNew) continue;
      const key = item.link || item.id;
      if (notifiedRef.current.has(key)) continue;
      notifiedRef.current.add(key);

      if (Notification.permission === 'granted') {
        new Notification(`[${item.query}] 새 뉴스`, {
          body: item.title,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: key,
        });
      }
    }
  }, [news]);

  return { permission, enablePush };
}

// 뱃지 카운트 설정
export function setAppBadge(count) {
  if (navigator.setAppBadge) {
    count > 0 ? navigator.setAppBadge(count).catch(() => {}) : navigator.clearAppBadge().catch(() => {});
  }
}
