import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const POLL_INTERVAL = 2 * 60 * 1000; // 2분
const SEEN_KEY = 'newsradar_seen';
const SEEN_MAX = 500; // 최대 저장 개수

function loadSeen() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); }
  catch { return new Set(); }
}

function saveSeen(set) {
  try {
    // 최신 N개만 유지
    const arr = [...set].slice(-SEEN_MAX);
    localStorage.setItem(SEEN_KEY, JSON.stringify(arr));
  } catch {}
}

export function useNews(topics, days = 7) {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [newCount, setNewCount] = useState(0);
  // seenIds는 localStorage에서 복원 → 새로고침해도 유지
  const seenIds = useRef(loadSeen());

  const topicsKey = topics.join(',');

  // 초기 로드
  useEffect(() => {
    if (!topicsKey) { setNews([]); return; }

    let cancelled = false;
    setNews([]);
    setNewCount(0);
    setLoading(true);
    setError(null);

    axios.get('/api/news', { params: { topics: topicsKey, days } })
      .then(({ data }) => {
        if (cancelled) return;
        const items = data.map(item => {
          const key = item.link || item.id;
          const isNew = !seenIds.current.has(key);
          // 초기 로드는 isNew로 표시하지 않음 (이미 알고 있는 기사)
          seenIds.current.add(key);
          return { ...item, isNew: false };
        });
        saveSeen(seenIds.current);
        setNews(items);
      })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [topicsKey, days]);

  // 폴링 — 여기서만 isNew: true
  useEffect(() => {
    if (!topicsKey) return;
    const id = setInterval(() => {
      axios.get('/api/news', { params: { topics: topicsKey, poll: '1', days } })
        .then(({ data }) => {
          const fresh = [];
          for (const item of data) {
            const key = item.link || item.id;
            if (!seenIds.current.has(key)) {
              seenIds.current.add(key);
              fresh.push({ ...item, isNew: true });
            }
          }
          if (fresh.length > 0) {
            saveSeen(seenIds.current);
            setNews(prev => [...fresh, ...prev]);
            setNewCount(c => c + fresh.length);
          }
        })
        .catch(() => {});
    }, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [topicsKey, days]);

  const refresh = () => {
    if (!topicsKey) return;
    setLoading(true);
    axios.get('/api/news', { params: { topics: topicsKey, days } })
      .then(({ data }) => {
        const fresh = [];
        for (const item of data) {
          const key = item.link || item.id;
          if (!seenIds.current.has(key)) {
            seenIds.current.add(key);
            fresh.push({ ...item, isNew: true });
          }
        }
        if (fresh.length > 0) {
          saveSeen(seenIds.current);
          setNews(prev => [...fresh, ...prev]);
          setNewCount(c => c + fresh.length);
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  return { news, loading, error, newCount, clearNewCount: () => setNewCount(0), refresh };
}
