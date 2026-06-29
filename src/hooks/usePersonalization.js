import { useState, useCallback } from 'react';

const READ_KEY = 'nr_read_v1';
// { [topic]: { readAt: number, scrollY: number } }

function loadStore() {
  try { return JSON.parse(localStorage.getItem(READ_KEY) || '{}'); }
  catch { return {}; }
}

function persistStore(val) {
  try { localStorage.setItem(READ_KEY, JSON.stringify(val)); } catch {}
}

/* ── Change detection (rule-based, no AI) ──
 *
 * For each topic, compare article pubDates vs the last time the user
 * opened that Magazine (readAt). Articles newer than readAt are "new".
 *
 * Level:
 *  'high'   — 3+ new articles
 *  'medium' — 1–2 new articles
 *  'none'   — no new articles
 *
 * reason — title of the most recent new article (truncated)
 */
function computeChange(topic, issue, readAt) {
  const articles = issue?.articles || [];
  if (!articles.length) return { level: 'none', newCount: 0, reason: null };

  if (!readAt) {
    // Never read: all articles are "new"
    const newest = [...articles].sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))[0];
    const reason = newest
      ? newest.title.slice(0, 38) + (newest.title.length > 38 ? '…' : '')
      : null;
    return {
      level: articles.length >= 3 ? 'high' : 'medium',
      newCount: articles.length,
      reason,
    };
  }

  const newArts = articles.filter(a => new Date(a.pubDate).getTime() > readAt);
  if (!newArts.length) return { level: 'none', newCount: 0, reason: null };

  const newest = [...newArts].sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))[0];
  const reason = newest.title.slice(0, 38) + (newest.title.length > 38 ? '…' : '');
  return {
    level: newArts.length >= 3 ? 'high' : 'medium',
    newCount: newArts.length,
    reason,
  };
}

export function usePersonalization(issues) {
  const [readStore, setReadStore] = useState(loadStore);

  /* ── Derived: change map & top pick ── */
  const changeMap = {};
  for (const issue of issues) {
    const readAt = readStore[issue.topic]?.readAt || null;
    changeMap[issue.topic] = computeChange(issue.topic, issue, readAt);
  }

  // "오늘의 TOP PICK": highest-change unread topic
  const topPick = (() => {
    for (const level of ['high', 'medium']) {
      const match = issues.find(i => changeMap[i.topic]?.level === level);
      if (match) return match.topic;
    }
    return null;
  })();

  /* ── isUnread ── */
  const isUnread = useCallback((topic, issue) => {
    const readAt = readStore[topic]?.readAt;
    if (!readAt) return true;
    const articles = issue?.articles || [];
    return articles.some(a => new Date(a.pubDate).getTime() > readAt);
  }, [readStore]);

  /* ── Actions ── */

  // Call when user opens a Magazine: reset "new" state for this topic
  const markOpened = useCallback((topic) => {
    setReadStore(prev => {
      const next = { ...prev, [topic]: { ...prev[topic], readAt: Date.now() } };
      persistStore(next);
      return next;
    });
  }, []);

  // Call when user leaves IssuePage: save scroll position for "이어보기"
  const saveScrollY = useCallback((topic, y) => {
    if (!topic) return;
    setReadStore(prev => {
      const next = { ...prev, [topic]: { ...prev[topic], scrollY: Math.round(y) } };
      persistStore(next);
      return next;
    });
  }, []);

  return { changeMap, topPick, readStore, isUnread, markOpened, saveScrollY };
}
