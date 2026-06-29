import CategoryImage from '../components/CategoryImage';

function timeAgo(d) {
  if (!d) return null;
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60)    return '방금 전';
  if (s < 3600)  return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

export default function TopStoryDetail({ story, stories, onBack, onNavigate }) {
  const paragraphs   = (story.summary || '').split(/\n\n+/).filter(Boolean);
  const currentIdx   = stories.findIndex(s => s.id === story.id);
  const prevStory    = currentIdx > 0 ? stories[currentIdx - 1] : null;
  const nextStory    = currentIdx < stories.length - 1 ? stories[currentIdx + 1] : null;

  const sourceDomains = story.articles?.map(a => {
    try { return new URL(a.link).hostname.replace(/^www\./, ''); } catch { return null; }
  }).filter(Boolean);

  return (
    <div className="story-detail fade-up">

      {/* Back bar */}
      <button className="story-detail__back" onClick={onBack}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        TOP STORIES
      </button>

      {/* Hero image */}
      <div className="story-detail__hero">
        <CategoryImage
          imageUrl={story.imageUrl}
          category={story.category}
          sourceDomains={sourceDomains}
          style={{ width: '100%', height: '100%' }}
        />
        <div className="story-detail__hero-scrim" />
      </div>

      {/* Body */}
      <div className="story-detail__body">

        {story.category && (
          <p className="story-detail__category">{story.category}</p>
        )}

        <h1 className="story-detail__headline">{story.headline}</h1>

        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '7px', letterSpacing: '0.22em', color: '#4a3a28', marginBottom: 20, lineHeight: 1 }}>
          AI DAILY EDITION · {timeAgo(story.generatedAt)}
        </p>

        {/* Why it matters */}
        {story.whyItMatters && (
          <>
            <p className="story-detail__why">{story.whyItMatters}</p>
            <div className="story-detail__divider" />
          </>
        )}

        {/* AI Summary */}
        {paragraphs.length > 0 && (
          <>
            <p className="story-detail__section-label">AI SUMMARY</p>
            <div className="story-detail__summary">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="story-detail__divider" />
          </>
        )}

        {/* What to watch */}
        {story.whatToWatch?.length > 0 && (
          <>
            <p className="story-detail__section-label">WHAT TO WATCH</p>
            <ul className="story-detail__watchlist">
              {story.whatToWatch.map((item, i) => (
                <li key={i} className="story-detail__watch-item">
                  <span className="story-detail__watch-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="story-detail__watch-text">{item}</span>
                </li>
              ))}
            </ul>
            <div className="story-detail__divider" />
          </>
        )}

        {/* Related articles */}
        {story.articles?.length > 0 && (
          <>
            <p className="story-detail__section-label">RELATED ARTICLES</p>
            <div className="brief-detail__articles">
              {story.articles.slice(0, 4).map((art, i) => (
                <a
                  key={art.link || i}
                  href={art.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="brief-detail__article"
                >
                  <span className="brief-detail__article-source">{art.source || '—'}</span>
                  <span className="brief-detail__article-title">{art.title}</span>
                </a>
              ))}
            </div>
          </>
        )}

        {/* Story navigation */}
        {(prevStory || nextStory) && (
          <div className="story-detail__nav">
            {prevStory && (
              <button className="story-detail__nav-btn" onClick={() => onNavigate(prevStory)}>
                <div className="story-detail__nav-label">← PREVIOUS</div>
                <div className="story-detail__nav-title">{prevStory.headline}</div>
              </button>
            )}
            {nextStory && (
              <button className="story-detail__nav-btn" onClick={() => onNavigate(nextStory)}>
                <div className="story-detail__nav-label">NEXT →</div>
                <div className="story-detail__nav-title">{nextStory.headline}</div>
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
