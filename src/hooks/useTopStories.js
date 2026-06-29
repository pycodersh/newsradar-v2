import { useState, useEffect } from 'react';
import axios from 'axios';

const KEY = 'nr_top_stories_v4';
const TTL = 20 * 60 * 60 * 1000;

function loadCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && Date.now() - raw.ts < TTL) return raw.data;
  } catch {}
  return null;
}

export function useTopStories() {
  const cached = loadCache();
  const [stories, setStories] = useState(() => cached?.stories || []);
  const [editorsNote, setEditorsNote] = useState(() => cached?.editorsNote || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const applyData = (data) => {
    setStories(data.stories || []);
    setEditorsNote(data.editorsNote || '');
    localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), data }));
  };

  const fetchStories = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get('/api/top-stories', { timeout: 90000 });
      applyData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      await axios.post('/api/top-stories/refresh', {}, { timeout: 120000 });
      const { data } = await axios.get('/api/top-stories', { timeout: 10000 });
      applyData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loadCache()) fetchStories();
  }, []);

  return { stories, editorsNote, loading, error, refresh };
}
