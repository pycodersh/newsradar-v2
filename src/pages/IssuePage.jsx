import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import axios from 'axios';
import Timeline from '../components/Timeline';
import ContextChat from '../components/ContextChat';

/* ── Helpers ── */
function timeAgo(d) {
  if (!d) return null;
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

const IMP_LABEL = { high: 'HIGH', medium: 'MEDIUM', low: 'LOW' };
const IMP_COLOR = { high: 'var(--red)', medium: 'var(--text-2)', low: 'var(--text-4)' };

/* ── Magazine page definitions ── */
const PAGES = [
  { id: 'cover',     label: 'Cover'             },
  { id: 'contents',  label: 'Contents'           },
  { id: 'intro',     label: 'Topic Introduction' },
  { id: 'situation', label: 'Current Situation'  },
  { id: 'timeline',  label: 'Catch-up Timeline'  },
  { id: 'keypoints', label: 'Key Points'         },
  { id: 'matters',   label: 'Why It Matters'     },
  { id: 'articles',  label: 'Related Articles'   },
  { id: 'chat',      label: 'Context Chat'       },
];

const CONTENT_LIST = [
  { pageIdx: 2, label: 'Topic Introduction', needsAI: true  },
  { pageIdx: 3, label: 'Current Situation',  needsAI: true  },
  { pageIdx: 4, label: 'Catch-up Timeline',  needsAI: true  },
  { pageIdx: 5, label: 'Key Points',         needsAI: true  },
  { pageIdx: 6, label: 'Why It Matters',     needsAI: true  },
  { pageIdx: 7, label: 'Related Articles',   needsAI: false },
  { pageIdx: 8, label: 'Context Chat',       needsAI: false },
];

/* ── Shared: AI loading skeleton ── */
function PageSkeleton() {
  return (
    <div style={{ paddingTop: 48 }}>
      <div className="skeleton" style={{ height: 9, width: 80, marginBottom: 28 }} />
      {[100, 90, 85, 70].map((w, i) => (
        <div key={i} className="skeleton" style={{ height: 14, width: `${w}%`, marginBottom: 12 }} />
      ))}
    </div>
  );
}

/* ── Section label ── */
function SectionLabel({ children }) {
  return (
    <p className="t-label" style={{ marginBottom: 32 }}>{children}</p>
  );
}

/* ── PAGE: Cover ── */
function CoverPage({ issue }) {
  const imp = issue.importance || 'medium';
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      minHeight: '100%', padding: '80px 24px',
      textAlign: 'center',
    }}>
      <p className="t-label" style={{ marginBottom: 40, letterSpacing: '0.2em' }}>
        NEWSRADAR
      </p>

      <h1 className="serif" style={{
        fontSize: 'clamp(52px, 15vw, 96px)',
        fontWeight: 700, letterSpacing: '-0.04em',
        lineHeight: 0.88, color: 'var(--text)',
        marginBottom: 48,
        wordBreak: 'keep-all',
      }}>
        {issue.topic}
      </h1>

      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        fontFamily: 'var(--font-sans)',
      }}>
        <span style={{
          fontSize: 10, fontWeight: 800, letterSpacing: '0.12em',
          color: IMP_COLOR[imp],
        }}>
          {IMP_LABEL[imp]}
        </span>
        <span style={{ color: 'var(--border)' }}>·</span>
        <span style={{ fontSize: 11, color: 'var(--text-4)' }}>기사 {issue.articleCount}건</span>
        <span style={{ color: 'var(--border)' }}>·</span>
        <span style={{ fontSize: 11, color: 'var(--text-4)' }}>최근 7일</span>
      </div>
    </div>
  );
}

/* ── PAGE: Contents ── */
function ContentsPage({ loadingAI, savedPage, onGoTo }) {
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Contents</SectionLabel>

      {/* 이어보기 */}
      {savedPage > 1 && savedPage < PAGES.length && (
        <div style={{
          marginBottom: 32, padding: '14px 16px',
          border: '1px solid var(--border)', borderRadius: 3,
        }}>
          <p style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--font-sans)', marginBottom: 8 }}>
            {PAGES[savedPage].label}에서 이어보기
          </p>
          <button onClick={() => onGoTo(savedPage)} style={{
            fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase',
            color: 'var(--red)', background: 'none', border: 'none',
            cursor: 'pointer', fontFamily: 'var(--font-sans)', padding: 0,
          }}>
            이어보기 →
          </button>
        </div>
      )}

      {/* Contents list */}
      {CONTENT_LIST.map(({ pageIdx, label, needsAI }, i) => (
        <button
          key={pageIdx}
          onClick={() => onGoTo(pageIdx)}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            width: '100%', padding: '16px 0',
            borderBottom: '1px solid var(--border-2)',
            background: 'none', border: 'none', borderBottom: '1px solid var(--border-2)',
            cursor: 'pointer', textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <span style={{
              fontFamily: 'var(--font-serif)', fontWeight: 300,
              fontSize: 12, color: 'var(--text-4)', width: 20, flexShrink: 0,
            }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span style={{ fontSize: 14, color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
              {label}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {needsAI && loadingAI && (
              <div className="spinner" style={{ width: 10, height: 10, borderWidth: 1.5 }} />
            )}
            <span style={{ fontSize: 11, color: 'var(--text-4)' }}>→</span>
          </div>
        </button>
      ))}
    </div>
  );
}

/* ── PAGE: Topic Introduction ── */
function IntroPage({ analysis, loadingAI }) {
  if (loadingAI) return <PageSkeleton />;
  if (!analysis?.summary) return null;
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Topic Introduction</SectionLabel>
      <p className="serif" style={{
        fontSize: 'clamp(18px, 3vw, 22px)',
        lineHeight: 1.85, color: 'var(--text)',
        fontStyle: 'italic',
      }}>
        {analysis.summary}
      </p>
    </div>
  );
}

/* ── PAGE: Current Situation ── */
function SituationPage({ analysis, loadingAI }) {
  if (loadingAI) return <PageSkeleton />;
  if (!analysis?.currentSituation?.text) return null;
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Current Situation</SectionLabel>
      <p style={{
        fontSize: 17, lineHeight: 1.85,
        color: 'var(--text)', fontFamily: 'var(--font-sans)',
        letterSpacing: '-0.005em',
      }}>
        {analysis.currentSituation.text}
      </p>
      <p style={{
        marginTop: 20, fontSize: 10,
        color: 'var(--text-4)', fontFamily: 'var(--font-sans)',
        fontStyle: 'italic',
      }}>
        📰 기사 기반 · 수집된 최근 7일 기사 요약
      </p>
    </div>
  );
}

/* ── PAGE: Catch-up Timeline ── */
function TimelinePage({ analysis, loadingAI }) {
  if (loadingAI) return <PageSkeleton />;
  if (!analysis?.timeline?.length) return null;
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Catch-up Timeline</SectionLabel>
      <Timeline events={analysis.timeline} />
    </div>
  );
}

/* ── PAGE: Key Points ── */
function KeyPointsPage({ analysis, loadingAI }) {
  if (loadingAI) return <PageSkeleton />;
  if (!analysis?.keyPoints?.length) return null;
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Key Points</SectionLabel>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {analysis.keyPoints.map((pt, i) => (
          <div key={i} style={{
            display: 'flex', gap: 14,
            fontSize: 15, lineHeight: 1.7,
            color: 'var(--text)', fontFamily: 'var(--font-sans)',
          }}>
            <span style={{ color: 'var(--red)', fontWeight: 700, flexShrink: 0 }}>—</span>
            {pt}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── PAGE: Why It Matters ── */
function WhyMattersPage({ analysis, loadingAI }) {
  if (loadingAI) return <PageSkeleton />;
  if (!analysis?.whyItMatters) return null;
  return (
    <div style={{ padding: '48px 0' }}>
      <SectionLabel>Why It Matters</SectionLabel>
      <p style={{
        fontSize: 17, lineHeight: 1.85,
        color: 'var(--text)', fontFamily: 'var(--font-sans)',
      }}>
        {analysis.whyItMatters}
      </p>
    </div>
  );
}

/* ── PAGE: Related Articles ── */
function ArticlesPage({ issue }) {
  const articles = issue.articles.slice(0, 12);
  const [imgErrors, setImgErrors] = useState({});

  return (
    <div style={{ padding: '48px 0 32px' }}>
      <SectionLabel>Related Articles</SectionLabel>
      {articles.map((art, i) => {
        const hasThumbnail = art.imageUrl && !imgErrors[i];
        return (
          <a key={art.link || i} href={art.link} target="_blank" rel="noopener noreferrer"
            style={{
              display: 'flex', alignItems: 'flex-start', gap: 16,
              padding: '16px 0',
              borderBottom: i < articles.length - 1 ? '1px solid var(--border-2)' : 'none',
              textDecoration: 'none', transition: 'opacity 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.opacity = '0.6'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          >
            <span style={{
              fontFamily: 'var(--font-serif)', fontWeight: 300,
              fontSize: 12, color: 'var(--text-4)',
              flexShrink: 0, width: 22, marginTop: 2,
            }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{
                fontSize: 14, color: 'var(--text)',
                lineHeight: 1.5, letterSpacing: '-0.005em',
                fontFamily: 'var(--font-sans)', marginBottom: 5,
              }}>
                {art.title}
              </p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--red)', fontWeight: 600, fontFamily: 'var(--font-sans)' }}>
                  {art.source}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-4)' }}>·</span>
                <span style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-sans)' }}>
                  {timeAgo(art.pubDate)}
                </span>
              </div>
            </div>
            {hasThumbnail && (
              <div style={{ width: 72, height: 52, flexShrink: 0, overflow: 'hidden', borderRadius: 2 }}>
                <img
                  src={art.imageUrl}
                  onError={() => setImgErrors(prev => ({ ...prev, [i]: true }))}
                  alt=""
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            )}
            <ExternalLink size={12} style={{ color: 'var(--text-4)', flexShrink: 0, marginTop: 4 }} />
          </a>
        );
      })}
    </div>
  );
}

/* ── PAGE: Context Chat ── */
function ChatPage({ issue, analysis }) {
  return (
    <div style={{ padding: '48px 0 80px' }}>
      <SectionLabel>Context Chat</SectionLabel>
      <ContextChat
        topic={issue.topic}
        articles={issue.articles}
        currentSituation={analysis?.currentSituation}
        summary={analysis?.summary}
        keyPoints={analysis?.keyPoints}
        timeline={analysis?.timeline}
      />
    </div>
  );
}

/* ── AI error fallback ── */
const AI_PAGE_IDS = new Set(['intro', 'situation', 'timeline', 'keypoints', 'matters']);
function AIErrorPage({ onRetry }) {
  return (
    <div style={{ padding: '48px 0', textAlign: 'center' }}>
      <p style={{ fontSize: 14, color: 'var(--text-3)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
        AI 분석을 불러오지 못했습니다
      </p>
      <button onClick={onRetry} style={{
        fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase',
        color: 'var(--text-3)', background: 'none', border: 'none',
        cursor: 'pointer', fontFamily: 'var(--font-sans)',
        borderBottom: '1px solid var(--border)', paddingBottom: 2,
      }}>
        다시 시도 →
      </button>
    </div>
  );
}

/* ── Main ── */
export default function IssuePage({ issue, onBack, readInfo }) {
  const [analysis, setAnalysis] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const contentRef = useRef(null);
  const touchStartX = useRef(null);

  // Saved page index from last visit (stored via saveScrollY)
  const savedPage = (readInfo?.scrollY > 1 && readInfo?.scrollY < PAGES.length)
    ? readInfo.scrollY
    : 0;

  // Pass current page index as "scrollY" so usePersonalization saves it
  const handleBack = () => onBack(pageIdx);

  useEffect(() => {
    setPageIdx(0);
    setAnalysis(null);
    load();
  }, [issue.id]);

  // Scroll content area to top on page change
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [pageIdx]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowRight') setPageIdx(p => Math.min(p + 1, PAGES.length - 1));
      if (e.key === 'ArrowLeft')  setPageIdx(p => Math.max(p - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const load = async () => {
    setLoadingAI(true);
    setAiError(false);
    try {
      const { data } = await axios.post('/api/issue-analysis', {
        topic: issue.topic,
        articles: issue.articles,
      });
      setAnalysis(data);
    } catch {
      setAiError(true);
    } finally {
      setLoadingAI(false);
    }
  };

  const goNext = () => setPageIdx(p => Math.min(p + 1, PAGES.length - 1));
  const goPrev = () => setPageIdx(p => Math.max(p - 1, 0));
  const goTo   = (i) => setPageIdx(i);

  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 60) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const renderPage = () => {
    const pid = PAGES[pageIdx].id;

    if (aiError && AI_PAGE_IDS.has(pid)) {
      return <AIErrorPage onRetry={load} />;
    }

    switch (pid) {
      case 'cover':     return <CoverPage issue={issue} />;
      case 'contents':  return <ContentsPage loadingAI={loadingAI} savedPage={savedPage} onGoTo={goTo} />;
      case 'intro':     return <IntroPage analysis={analysis} loadingAI={loadingAI} />;
      case 'situation': return <SituationPage analysis={analysis} loadingAI={loadingAI} />;
      case 'timeline':  return <TimelinePage analysis={analysis} loadingAI={loadingAI} />;
      case 'keypoints': return <KeyPointsPage analysis={analysis} loadingAI={loadingAI} />;
      case 'matters':   return <WhyMattersPage analysis={analysis} loadingAI={loadingAI} />;
      case 'articles':  return <ArticlesPage issue={issue} />;
      case 'chat':      return <ChatPage issue={issue} analysis={analysis} />;
      default:          return null;
    }
  };

  const isFirst = pageIdx === 0;
  const isLast  = pageIdx === PAGES.length - 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden' }}>

      {/* ── Top bar ── */}
      <div style={{
        flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: 52,
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg)',
      }}>
        <button onClick={handleBack}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'var(--text-3)', background: 'none', border: 'none',
            cursor: 'pointer', fontFamily: 'var(--font-sans)', padding: 0,
            transition: 'color 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
        >
          <ArrowLeft size={12} /> Back
        </button>

        <span style={{
          fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
          color: 'var(--text-3)', fontFamily: 'var(--font-sans)',
        }}>
          {PAGES[pageIdx].label}
        </span>

        <span style={{ fontSize: 11, color: 'var(--text-4)', fontFamily: 'var(--font-sans)' }}>
          {pageIdx + 1} <span style={{ color: 'var(--border)' }}>/</span> {PAGES.length}
        </span>
      </div>

      {/* ── Progress bar ── */}
      <div style={{ height: 2, background: 'var(--border-2)', flexShrink: 0 }}>
        <div style={{
          height: '100%',
          width: `${((pageIdx + 1) / PAGES.length) * 100}%`,
          background: 'var(--text)',
          transition: 'width 0.3s ease',
        }} />
      </div>

      {/* ── Page content ── */}
      <div
        ref={contentRef}
        key={pageIdx}
        className="fade-up"
        style={{
          flex: 1, overflowY: 'auto',
          padding: '0 24px',
          maxWidth: 'var(--max-w)', margin: '0 auto', width: '100%',
          boxSizing: 'border-box',
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {renderPage()}
      </div>

      {/* ── Bottom navigation ── */}
      <div style={{
        flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: 56,
        borderTop: '1px solid var(--border)',
        background: 'var(--bg)',
      }}>
        <button onClick={goPrev} disabled={isFirst}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
            color: isFirst ? 'var(--border)' : 'var(--text-2)',
            background: 'none', border: 'none',
            cursor: isFirst ? 'default' : 'pointer',
            fontFamily: 'var(--font-sans)', padding: 0,
            transition: 'color 0.15s',
          }}
        >
          <ArrowLeft size={12} /> 이전
        </button>

        {/* Progress dots */}
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          {PAGES.map((_, i) => (
            <button key={i} onClick={() => goTo(i)}
              style={{
                width: i === pageIdx ? 20 : 5,
                height: 5, borderRadius: 3,
                background: i === pageIdx ? 'var(--text)' : 'var(--border)',
                border: 'none', cursor: 'pointer', padding: 0,
                transition: 'all 0.25s ease',
                flexShrink: 0,
              }}
            />
          ))}
        </div>

        <button onClick={goNext} disabled={isLast}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
            color: isLast ? 'var(--border)' : 'var(--text)',
            background: 'none', border: 'none',
            cursor: isLast ? 'default' : 'pointer',
            fontFamily: 'var(--font-sans)', padding: 0,
            transition: 'color 0.15s',
          }}
        >
          다음 <ArrowRight size={12} />
        </button>
      </div>

    </div>
  );
}
