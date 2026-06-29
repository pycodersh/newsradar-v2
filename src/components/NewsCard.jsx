import { useState, useEffect, useRef } from 'react';
import { ExternalLink, Sparkles, ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus, Bookmark } from 'lucide-react';
import axios from 'axios';
import { getFaviconUrl } from '../utils/sourceDomains';

function timeAgo(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return '방금 전';
  if (s < 3600) return `${Math.floor(s/60)}분 전`;
  if (s < 86400) return `${Math.floor(s/3600)}시간 전`;
  return `${Math.floor(s/86400)}일 전`;
}

const SENTIMENT = {
  positive: { Icon: TrendingUp,   color: '#22c55e', bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.25)',   label: '긍정' },
  negative: { Icon: TrendingDown, color: '#f87171', bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.25)', label: '부정' },
  neutral:  { Icon: Minus,        color: '#64748b', bg: 'rgba(255,255,255,0.05)', border: 'rgba(255,255,255,0.1)',  label: '중립' },
};
const IMPORTANCE = {
  high:   { label: '중요', color: '#a78bfa', bg: 'rgba(167,139,250,0.12)', border: 'rgba(167,139,250,0.25)' },
  medium: { label: '보통', color: '#60a5fa', bg: 'rgba(96,165,250,0.12)',  border: 'rgba(96,165,250,0.25)'  },
  low:    { label: '낮음', color: '#475569', bg: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.08)' },
};


const SourceBadge = ({ source, lang }) => {
  const [imgError, setImgError] = useState(false);
  const faviconUrl = getFaviconUrl(source);
  const isEn = lang === 'en';

  return (
    <span className="inline-flex items-center gap-1.5">
      {faviconUrl && !imgError ? (
        <img
          src={faviconUrl}
          alt=""
          width={14}
          height={14}
          className="rounded-sm"
          style={{ opacity: 0.85 }}
          onError={() => setImgError(true)}
        />
      ) : (
        /* 로고 없을 때 언어 배지 */
        <span
          className="text-[9px] font-black rounded px-1 py-px leading-none"
          style={isEn
            ? { background: 'rgba(59,130,246,0.15)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.25)' }
            : { background: 'rgba(255,255,255,0.07)', color: '#475569', border: '1px solid rgba(255,255,255,0.1)' }}>
          {isEn ? 'EN' : 'KR'}
        </span>
      )}
      <span className="text-[11px] text-[#475569] font-medium">{source}</span>
    </span>
  );
};

const TopicTag = ({ item }) => {
  const terms = (item.query || '').split('&').map(t => t.trim());
  const isAnd = terms.length > 1;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5"
      style={isAnd
        ? { background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', color: '#fcd34d' }
        : { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8' }}>
      {isAnd ? terms.map((t,i) => (
        <span key={i} className="flex items-center gap-0.5">
          {i > 0 && <span style={{ fontSize: 8, fontWeight: 900, letterSpacing: '0.1em', opacity: 0.7 }}>AND</span>}
          {t}
        </span>
      )) : item.query}
    </span>
  );
};

const delayClass = ['animate-fade-up','afd1','afd2','afd3'];

export default function NewsCard({ item, index = 0, bookmarked = false, onBookmark }) {
  const [expanded, setExpanded] = useState(false);
  const [ai, setAi] = useState(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [ogImage, setOgImage] = useState(item.imageUrl || null);
  const [ogLoaded, setOgLoaded] = useState(false);
  const cardRef = useRef(null);

  // Intersection Observer로 화면에 보일 때만 OG 이미지 fetch
  useEffect(() => {
    if (ogImage || !item.link || item.link === '#') return;
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        axios.get('/api/og-image', { params: { url: item.link } })
          .then(({ data }) => { if (data.imageUrl) setOgImage(data.imageUrl); })
          .catch(() => {});
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [item.link]);

  const handleAI = async (e) => {
    e.stopPropagation();
    if (ai) { setExpanded(v => !v); return; }
    setLoadingAi(true); setExpanded(true);
    try {
      const { data } = await axios.post('/api/summarize', { title: item.title, description: item.description, source: item.source });
      setAi(data);
    } catch { setAi({ summary: '요약을 불러올 수 없습니다.', keywords: [], sentiment: 'neutral', importance: 'low' }); }
    finally { setLoadingAi(false); }
  };

  const sent = SENTIMENT[ai?.sentiment] || SENTIMENT.neutral;
  const imp  = IMPORTANCE[ai?.importance] || IMPORTANCE.low;
  const SentIcon = sent.Icon;

  return (
    <article ref={cardRef} className={`rounded-2xl overflow-hidden group transition-all duration-300 ${delayClass[index % 4]} ${item.isNew ? 'glow-green' : ''}`}
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.14)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}>

      <div className="p-5">
        {/* Meta */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            {item.isNew && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5"
                style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', color: '#22c55e' }}>
                <span className="w-1 h-1 rounded-full bg-[#22c55e] pulse-dot" />NEW
              </span>
            )}
            <TopicTag item={item} />
            <SourceBadge source={item.source} lang={item.lang} />
            <span className="text-[11px] text-[#2d3748]">·</span>
            <span className="text-[11px] text-[#374151]">{timeAgo(item.pubDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            {onBookmark && (
              <button onClick={e => { e.stopPropagation(); onBookmark(item); }}
                className="transition-all cursor-pointer"
                style={{ color: bookmarked ? '#f59e0b' : '#374151' }}
                onMouseEnter={e => { if (!bookmarked) e.currentTarget.style.color = '#94a3b8'; }}
                onMouseLeave={e => { if (!bookmarked) e.currentTarget.style.color = '#374151'; }}
                aria-label={bookmarked ? '북마크 해제' : '북마크'}>
                <Bookmark size={13} fill={bookmarked ? '#f59e0b' : 'none'} />
              </button>
            )}
            <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
              className="opacity-0 group-hover:opacity-100 transition-opacity text-[#374151] hover:text-[#94a3b8] cursor-pointer" aria-label="원문 보기">
              <ExternalLink size={13} />
            </a>
          </div>
        </div>

        {/* Headline */}
        <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="block group/link">
          <h3 className={`text-[15px] font-semibold leading-[1.5] text-[#e2e8f0] group-hover/link:text-white transition-colors ${ogImage ? 'mb-3' : 'mb-4'}`}
            style={{ letterSpacing: '-0.01em' }}>
            {item.title}
          </h3>
        </a>

        {/* OG 이미지 */}
        {ogImage && (
          <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="block mb-4">
            <div className="rounded-xl overflow-hidden" style={{ height: 180, background: 'rgba(255,255,255,0.04)' }}>
              <img
                src={ogImage}
                alt=""
                loading="lazy"
                onLoad={() => setOgLoaded(true)}
                onError={() => setOgImage(null)}
                className="w-full h-full object-cover transition-opacity duration-300"
                style={{ opacity: ogLoaded ? 1 : 0 }}
              />
            </div>
          </a>
        )}

        {/* AI button */}
        <button onClick={handleAI}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium rounded-full px-3 py-1.5 cursor-pointer transition-all duration-200"
          style={expanded
            ? { background: 'rgba(139,92,246,0.18)', border: '1px solid rgba(139,92,246,0.35)', color: '#c4b5fd' }
            : { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#64748b' }}
          onMouseEnter={e => { if (!expanded) { e.currentTarget.style.background = 'rgba(139,92,246,0.12)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.3)'; e.currentTarget.style.color = '#c4b5fd'; }}}
          onMouseLeave={e => { if (!expanded) { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#64748b'; }}}>
          <Sparkles size={12} />
          {ai ? (expanded ? '접기' : 'AI 요약') : 'AI 요약'}
          {ai && (expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />)}
        </button>
      </div>

      {/* AI Panel */}
      {expanded && (
        <div className="border-t px-5 py-4" style={{ borderColor: 'rgba(255,255,255,0.07)', background: 'rgba(0,0,0,0.25)' }}>
          {loadingAi ? (
            <div className="space-y-2.5">
              <div className="skeleton h-3 w-full" /><div className="skeleton h-3 w-5/6" />
              <div className="skeleton h-3 w-4/6" /><div className="skeleton h-3 w-3/4" /><div className="skeleton h-3 w-2/4 mt-1" />
              <div className="flex gap-2 mt-3">{[60,75,55,80,50].map((w,i) => <div key={i} className="skeleton h-5 rounded-full" style={{width:w}} />)}</div>
            </div>
          ) : ai && (
            <>
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-1"
                  style={{ background: imp.bg, border: `1px solid ${imp.border}`, color: imp.color }}>{imp.label}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-1"
                  style={{ background: sent.bg, border: `1px solid ${sent.border}`, color: sent.color }}>
                  <SentIcon size={11} />{sent.label}
                </span>
              </div>
              <p className="text-[13px] text-[#94a3b8] leading-[1.75] mb-3 font-light">{ai.summary}</p>
              <div className="flex flex-wrap gap-1.5">
                {(ai.keywords||[]).map(kw => (
                  <span key={kw} className="text-[11px] font-medium rounded-full px-2.5 py-0.5"
                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)', color: '#64748b' }}>
                    #{kw}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}
