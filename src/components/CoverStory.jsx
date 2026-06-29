import { ArrowRight } from 'lucide-react';

export default function CoverStory({ cover, onOpen }) {
  const hasImage = !!cover.imageUrl;

  return (
    <div className="fade-up cover-story-root" style={{ cursor: 'pointer' }} onClick={onOpen}>
      <div className="cover-wrap" style={{ minHeight: 400, position: 'relative', overflow: 'hidden' }}>

        {/* Background image */}
        {hasImage && (
          <>
            <img
              src={cover.imageUrl}
              alt=""
              className="cover-bg-image"
            />
            {/* Theme overlay: light = ivory tint, dark = black tint */}
            <div className="cover-image-overlay" />
          </>
        )}

        {/* Bottom gradient — fades image into content area */}
        <div className="cover-gradient" />

        {/* Top red stripe */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'var(--red)', zIndex: 20 }} />

        {/* Content */}
        <div style={{ position: 'relative', zIndex: 10, padding: '40px 40px 44px' }}>
          {/* Top row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 48 }}>
            <span className="cover-label-muted cover-label">
              Cover Story
            </span>
            <span className="cover-meta">
              {cover.edition}  ·  {cover.date}
            </span>
          </div>

          {/* Topic label */}
          <p style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.3em',
            textTransform: 'uppercase', color: 'var(--red)',
            marginBottom: 12, fontFamily: 'var(--font-sans)',
          }}>
            {cover.topic}
          </p>

          {/* Magazine title */}
          <h1 className="serif cover-title">
            {cover.magazineTitle}
          </h1>

          {/* Subtitle */}
          <p className="serif cover-subtitle">
            {cover.magazineSubtitle}
          </p>

          {/* CTA */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              fontSize: 12, fontWeight: 700, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'var(--red)',
              fontFamily: 'var(--font-sans)',
            }}>
              분석 보기 <ArrowRight size={13} />
            </span>
            <span className="cover-count">
              기사 {cover.articleCount}건
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
