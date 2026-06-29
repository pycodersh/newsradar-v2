import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const POLL_INTERVAL = 3 * 60 * 1000;

export function useIssues(topics, days = 7) {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [coverStory, setCoverStory] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const topicsKey = topics.join(',');
  const lastTopicsKey = useRef(null);

  useEffect(() => {
    if (!topicsKey) { setIssues([]); setCoverStory(null); return; }
    let cancelled = false;

    setLoading(true);
    setError(null);
    if (topicsKey !== lastTopicsKey.current) {
      setIssues([]);
      setCoverStory(null);
      lastTopicsKey.current = topicsKey;
    }

    axios.get('/api/issues', { params: { topics: topicsKey, days } })
      .then(({ data }) => {
        if (cancelled) return;
        setIssues(data);
        setLastUpdated(new Date());
        setError(null);
      })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [topicsKey, days]);

  // Background polling for new issues
  useEffect(() => {
    if (!topicsKey) return;
    const id = setInterval(() => {
      axios.get('/api/issues', { params: { topics: topicsKey, days } })
        .then(({ data }) => {
          setIssues(prev => {
            // Merge: update existing + add new topics
            const updated = [...data];
            return updated;
          });
        })
        .catch(() => {});
    }, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [topicsKey, days]);

  const refresh = () => {
    if (!topicsKey) return;
    setLoading(true);
    axios.get('/api/issues', { params: { topics: topicsKey, days } })
      .then(({ data }) => { setIssues(data); setLastUpdated(new Date()); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  return { issues, loading, error, coverStory, lastUpdated, refresh };
}
