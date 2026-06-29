import { useState } from 'react';
import { ArrowRight, Flame, Minus } from 'lucide-react';

function timeAgo(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

const IMPORTANCE = {
  high:   { label: '매우 중요', cls: 'badge-high' },
  medium: { label: '중요',     cls: 'badge-medium' },
  low:    { label: '참고',     cls: 'badge-low' },
};

export default function StoryCard({ issue, index = 0, onOpen, isCover = false }) {
  const [imgError, setImgError] = useState(false);
  const imp = IMPORTANCE[issue.importance] || IMPORTANCE.low;
  const delayClasses = ['animate-fade-up', 'afd1', 'afd2', 'afd3', 'afd4', 'afd5'];

  return (
    <article
      className={`card cursor-pointer group overflow-hidden ${delayClasses[index % 6]}`}
      onClick={onOpen}
      style={{ display: 'flex', flexDirection: 'column' }}>

      {/* Image */}
      {issue.imageUrl && !imgError && (
        <div style={{ height: isCover ? 200 : 140, overflow: 'hidden', borderRadius: '12px 12px 0 0', flexShrink: 0 }}>
          <img
            src={issue.imageUrl}
            alt=""
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      )}

      <div className="p-4 flex flex-col flex-1">
        {/* Meta row */}
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-semibold rounded-full px-2.5 py-0.5 ${imp.cls}`}>
              {imp.label}
            </span>
            <span className="text-[11px] font-bold rounded-full px-2.5 py-0.5"
              style={{ background: 'var(--bg-secondary)', color: 'var(--accent-2)', border: '1px solid var(--border)' }}>
              {issue.topic}
            </span>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>
            {timeAgo(issue.pubDate)}
          </span>
        </div>

        {/* Title */}
        <h3 className={`serif font-semibold leading-snug mb-3 group-hover:opacity-80 transition-opacity ${isCover ? 'text-[17px]' : 'text-[15px]'}`}
          style={{ color: 'var(--text)', letterSpacing: '-0.01em', flex: 1 }}>
          {issue.title}
        </h3>

        {/* Footer */}
        <div className="flex items-center justify-between mt-auto pt-2"
          style={{ borderTop: '1px solid var(--border-2)' }}>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-3)' }}>
            {issue.importance === 'high' && <Flame size={11} style={{ color: 'var(--accent)' }} />}
            {issue.importance === 'medium' && <Flame size={11} style={{ color: '#b45309' }} />}
            {issue.importance === 'low' && <Minus size={11} />}
            <span>기사 {issue.articleCount}건</span>
            <span>·</span>
            <span>{issue.source}</span>
          </div>
          <ArrowRight size={14} style={{ color: 'var(--text-3)' }} className="group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </article>
  );
}
