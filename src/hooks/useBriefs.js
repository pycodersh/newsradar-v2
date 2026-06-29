import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { getSearchVariants } from '../utils/normalizer';
import { getCoverImage } from '../utils/coverImages';

const KEY = 'nr_briefs_v1';
const MAX = 50;
const AUTO_UPDATE_INTERVAL = 20 * 60 * 60 * 1000; // 20h

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}

function save(briefs) {
  localStorage.setItem(KEY, JSON.stringify(briefs.slice(0, MAX)));
}

function bumpVersion(current) {
  const v = Math.round((parseFloat(current || 1) + 0.1) * 10) / 10;
  return parseFloat(v.toFixed(1));
}

export function useBriefs() {
  const [briefs, setBriefs] = useState(load);
  const [generating, setGenerating] = useState(null);
  const [updatingIds, setUpdatingIds] = useState(new Set());
  const autoRunRef = useRef(false);

  useEffect(() => { save(briefs); }, [briefs]);

  // ── 자동 추적: 앱 실행 시 20h 이상 된 Living Brief 백그라운드 업데이트 ──
  useEffect(() => {
    if (autoRunRef.current) return;
    autoRunRef.current = true;

    const stale = briefs.filter(b =>
      b.keywordId && b.generatedAt && Date.now() - (b.lastCheckedAt || b.generatedAt) > AUTO_UPDATE_INTERVAL
    );
    if (!stale.length) return;

    (async () => {
      for (const brief of stale) {
        await runAutoUpdate(brief);
        await new Promise(r => setTimeout(r, 2000));
      }
    })();
  }, []);

  const runAutoUpdate = async (brief) => {
    if (!brief.keywordId) return;
    const keywords = JSON.parse(localStorage.getItem('nr_keywords_v3') || '[]');
    const keyword = keywords.find(k => k.id === brief.keywordId);
    if (!keyword) return;

    setUpdatingIds(prev => new Set([...prev, brief.id]));
    setBriefs(prev => prev.map(b => b.id === brief.id ? { ...b, status: 'updating' } : b));

    try {
      const seenUrls = brief.seenUrls || (brief.articles || []).map(a => a.link).filter(Boolean);
      const { data } = await axios.post('/api/brief-update', {
        keyword,
        seenUrls,
        existingBrief: { summary: brief.summary, keyPoints: brief.keyPoints, conclusion: brief.conclusion, whyNow: brief.whyNow },
      }, { timeout: 60000 });

      if (data.noUpdate) {
        setBriefs(prev => prev.map(b => b.id === brief.id
          ? { ...b, status: 'ready', lastCheckedAt: Date.now() }
          : b
        ));
      } else {
        const newVersion = bumpVersion(brief.version);
        const changeEntry = {
          version: newVersion.toFixed(1),
          date: Date.now(),
          summary: `새 기사 ${data.newArticleCount}건 반영`,
          changes: [`새 기사 ${data.newArticleCount}건 추가`, 'AI Summary 수정'],
        };
        setBriefs(prev => prev.map(b => {
          if (b.id !== brief.id) return b;
          const newSeenUrls = [...new Set([...seenUrls, ...(data.newArticles || []).map(a => a.link).filter(Boolean)])];
          return {
            ...b,
            summary: data.summary || b.summary,
            keyPoints: data.keyPoints || b.keyPoints,
            conclusion: data.conclusion || b.conclusion,
            whyNow: data.whyNow || b.whyNow,
            articles: [...(data.newArticles || []), ...(b.articles || [])].slice(0, 20),
            seenUrls: newSeenUrls,
            hasNewUpdate: true,
            newArticleCount: data.newArticleCount || 0,
            status: 'new',
            lastCheckedAt: Date.now(),
            updatedAt: Date.now(),
            version: newVersion,
            changeLog: [...(b.changeLog || []), changeEntry],
            lastUpdateInfo: changeEntry.changes,
          };
        }));
      }
    } catch {
      setBriefs(prev => prev.map(b => b.id === brief.id ? { ...b, status: 'failed', lastCheckedAt: Date.now() } : b));
    } finally {
      setUpdatingIds(prev => { const s = new Set(prev); s.delete(brief.id); return s; });
    }
  };

  // ── generateBrief: Living Brief — 기존 브리프 있으면 업데이트, 없으면 생성 ──
  const generateBrief = async (keyword) => {
    if (generating) return { error: '이미 생성 중입니다.' };
    setGenerating(keyword.id);

    try {
      const days = keyword.dateRange || 30;
      let combinedArticles = [];

      // 1차: AND 복합 쿼리 — 모든 키워드가 함께 언급된 기사 우선
      if (keyword.keywords.length > 1) {
        try {
          const andQuery = keyword.keywords.join('&');
          const { data: andResult } = await axios.get('/api/issues', {
            params: { topics: andQuery, days },
          });
          if (andResult?.length && andResult[0]?.articles?.length) {
            combinedArticles = andResult[0].articles;
          }
        } catch { /* AND 검색 실패 시 2차로 fallback */ }
      }

      // 2차: AND 결과 부족 시 개별 키워드 검색으로 보완
      if (combinedArticles.length < 3 && keyword.keywords.length > 1) {
        const { data: perKeyword } = await axios.get('/api/issues', {
          params: { topics: keyword.keywords.join(','), days },
        });
        if (perKeyword?.length) {
          const seen = new Set(combinedArticles.map(a => a.link));
          for (const iss of perKeyword) {
            for (const art of (iss.articles || [])) {
              if (!seen.has(art.link)) { seen.add(art.link); combinedArticles.push(art); }
            }
          }
        }
      }

      // 3차: 여전히 부족 시 alias 확장 변형 쿼리
      if (combinedArticles.length < 3) {
        const variants = getSearchVariants(keyword.keywords);
        for (const query of variants) {
          const { data } = await axios.get('/api/issues', {
            params: { topics: query, days },
          });
          if (data?.length && data[0]?.articles?.length) {
            const seen = new Set(combinedArticles.map(a => a.link));
            for (const art of (data[0].articles || [])) {
              if (!seen.has(art.link)) { seen.add(art.link); combinedArticles.push(art); }
            }
            break;
          }
        }
      }

      if (!combinedArticles.length) {
        setGenerating(null);
        return { error: '관련 기사를 찾지 못했습니다.\n키워드를 조금 더 넓게 입력해보세요.' };
      }

      const issue = {
        articles: combinedArticles.slice(0, 15),
        articleCount: combinedArticles.length,
      };

      const { data: analysis } = await axios.post('/api/issue-analysis', {
        topic: keyword.label, articles: issue.articles,
      });

      // 12개 카테고리 커버 이미지 시스템 (중복 방지 포함)
      let imageUrl = null;
      try {
        imageUrl = await getCoverImage(analysis.category || '');
      } catch {}

      const sourceDomains = [...new Set(
        (issue.articles || [])
          .map(a => { try { return new URL(a.link).hostname.replace(/^www\./, ''); } catch { return null; } })
          .filter(Boolean)
      )].slice(0, 3);

      const seenUrls = (issue.articles || []).map(a => a.link).filter(Boolean);
      const now = Date.now();

      // 기존 Living Brief 찾기
      const currentBriefs = load();
      const existing = currentBriefs.find(b => b.keywordId === keyword.id);

      if (existing) {
        // Living Brief 업데이트 (in-place)
        const newVersion = bumpVersion(existing.version);
        const changeEntry = {
          version: newVersion.toFixed(1),
          date: now,
          summary: '전체 업데이트',
          changes: ['AI Summary 전면 갱신', `기사 ${issue.articleCount}건 분석`, 'Timeline 업데이트'],
        };
        const updated = {
          ...existing,
          label: keyword.label,
          keywords: keyword.keywords,
          dateRange: keyword.dateRange,
          updatedAt: now,
          lastCheckedAt: now,
          articleCount: issue.articleCount,
          articles: issue.articles,
          seenUrls,
          imageUrl: imageUrl || existing.imageUrl,
          sourceDomains,
          keyPoints: analysis.keyPoints || existing.keyPoints,
          conclusion: analysis.conclusion || existing.conclusion,
          whyNow: analysis.whyNow || existing.whyNow,
          summary: analysis.summary || existing.summary,
          timeline: analysis.timeline || existing.timeline,
          category: analysis.category || existing.category,
          secondaryCategories: analysis.secondaryCategories || existing.secondaryCategories || [],
          headline: analysis.headline || existing.headline,
          hasNewUpdate: false,
          newArticleCount: 0,
          status: 'ready',
          version: newVersion,
          changeLog: [...(existing.changeLog || [{ version: '1.0', date: existing.generatedAt, summary: '최초 생성', changes: ['최초 생성'] }]), changeEntry],
          lastUpdateInfo: changeEntry.changes,
        };
        setBriefs(prev => prev.map(b => b.id === existing.id ? updated : b));
        setGenerating(null);
        return { brief: updated };
      } else {
        // 최초 생성
        const brief = {
          id: `brief-${now}`,
          keywordId: keyword.id,
          label: keyword.label,
          keywords: keyword.keywords,
          dateRange: keyword.dateRange,
          createdAt: now,
          generatedAt: now,
          updatedAt: now,
          lastCheckedAt: now,
          articleCount: issue.articleCount,
          articles: issue.articles,
          seenUrls,
          imageUrl,
          sourceDomains,
          keyPoints: analysis.keyPoints || [],
          conclusion: analysis.conclusion || '',
          whyNow: analysis.whyNow || '',
          summary: analysis.summary || '',
          timeline: analysis.timeline || [],
          category: analysis.category || '',
          secondaryCategories: analysis.secondaryCategories || [],
          headline: analysis.headline || '',
          hasNewUpdate: false,
          newArticleCount: 0,
          status: 'ready',
          version: 1,
          changeLog: [{ version: '1.0', date: now, summary: '최초 생성', changes: ['최초 생성'] }],
          lastUpdateInfo: [],
        };
        setBriefs(prev => [brief, ...prev]);
        setGenerating(null);
        return { brief };
      }
    } catch (err) {
      setGenerating(null);
      return { error: err.message || '브리핑 생성에 실패했습니다.' };
    }
  };

  const clearNewUpdate = (briefId) => {
    setBriefs(prev => prev.map(b => b.id === briefId
      ? { ...b, hasNewUpdate: false, status: 'ready' }
      : b
    ));
  };

  const deleteBrief = (id) => {
    setBriefs(prev => prev.filter(b => b.id !== id));
  };

  return { briefs, generateBrief, generating, deleteBrief, updatingIds, clearNewUpdate };
}
