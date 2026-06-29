import { useState, useEffect } from 'react';
import { normalizeKeyword, deduplicateKeywords } from '../utils/normalizer';

const KEY = 'nr_keywords_v3';
const MAX_RADARS = 5;

function migrateDateRange(v) {
  if (v === 365 || v === 0 || v > 180) return 180;
  return v || 30;
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY)) || [];
    return data.map(k => ({ ...k, dateRange: migrateDateRange(k.dateRange) }));
  }
  catch { return []; }
}

export function useKeywords() {
  const [keywords, setKeywords] = useState(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(keywords));
  }, [keywords]);

  const addKeyword = ({ keywords: rawKws, dateRange }) => {
    const originalKeywords = rawKws.map(k => k.trim()).filter(Boolean);
    const normalizedKws = deduplicateKeywords(originalKeywords);
    if (!normalizedKws.length) return null;

    const label = normalizedKws.join(' + ');
    const entry = {
      id: `kw-${Date.now()}`,
      keywords: normalizedKws,       // 검색에 사용
      originalKeywords,              // 사용자 원본 입력
      dateRange,
      label,
      addedAt: Date.now(),
    };
    setKeywords(prev => {
      if (prev.length >= MAX_RADARS) return prev;
      if (prev.some(k => k.label.toLowerCase() === label.toLowerCase())) return prev;
      return [entry, ...prev];
    });
    return entry;
  };

  const removeKeyword = (id) => {
    setKeywords(prev => prev.filter(k => k.id !== id));
  };

  const updateKeyword = (id, updates) => {
    setKeywords(prev => prev.map(k => k.id === id ? { ...k, ...updates } : k));
  };

  return { keywords, addKeyword, removeKeyword, updateKeyword };
}
