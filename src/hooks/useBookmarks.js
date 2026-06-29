import { useState, useCallback } from 'react';

const KEY = 'newsradar_bookmarks';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); }
  catch { return []; }
}

export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState(load);

  const toggle = useCallback((item) => {
    setBookmarks(prev => {
      const exists = prev.some(b => b.link === item.link);
      const next = exists
        ? prev.filter(b => b.link !== item.link)
        : [{ ...item, bookmarkedAt: new Date().toISOString() }, ...prev];
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const isBookmarked = useCallback((link) => bookmarks.some(b => b.link === link), [bookmarks]);

  return { bookmarks, toggle, isBookmarked };
}
