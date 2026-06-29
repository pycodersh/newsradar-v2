import { useState } from 'react';

const CATEGORY_STYLE = {
  '세계':       { bg: '#0D1B2A', accent: 'rgba(160,200,255,0.7)' },
  '경제':       { bg: '#0A2010', accent: 'rgba(80,200,120,0.7)' },
  '금융·투자':  { bg: '#0A1830', accent: 'rgba(100,170,255,0.7)' },
  '산업·기업':  { bg: '#18120A', accent: 'rgba(220,170,80,0.7)' },
  '정치':       { bg: '#1A0A0E', accent: 'rgba(220,100,100,0.7)' },
  '국방·안보':  { bg: '#0D1210', accent: 'rgba(100,200,160,0.7)' },
  '과학·기술':  { bg: '#0E0A20', accent: 'rgba(180,130,255,0.7)' },
  '환경·에너지':{ bg: '#081A0A', accent: 'rgba(80,220,100,0.7)' },
  '사회':       { bg: '#1A0A14', accent: 'rgba(240,120,160,0.7)' },
  '건강':       { bg: '#0A1A1A', accent: 'rgba(60,210,200,0.7)' },
  '문화·스포츠':{ bg: '#1A100A', accent: 'rgba(255,170,80,0.7)' },
  '재난':       { bg: '#1A0808', accent: 'rgba(255,90,90,0.7)' },
  default:      { bg: '#111118', accent: 'rgba(180,180,210,0.7)' },
};

function getCategoryStyle(category) {
  return CATEGORY_STYLE[category] || CATEGORY_STYLE.default;
}

function SourceLogos({ domains, size = 20 }) {
  if (!domains?.length) return null;
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      {domains.slice(0, 3).map(d => (
        <img
          key={d}
          src={`https://www.google.com/s2/favicons?domain=${d}&sz=64`}
          alt={d}
          style={{ width: size, height: size, borderRadius: 3, opacity: 0.7 }}
          onError={e => e.currentTarget.style.display = 'none'}
        />
      ))}
    </div>
  );
}

export default function CategoryImage({ imageUrl, category, sourceDomains, style = {} }) {
  const [loaded, setLoaded] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const { bg, accent } = getCategoryStyle(category);

  if (imageUrl && !imgErr) {
    return (
      <img
        src={imageUrl}
        alt=""
        loading="lazy"
        style={{
          objectFit: 'cover',
          display: 'block',
          opacity: loaded ? 1 : 0,
          transition: 'opacity 0.45s ease',
          ...style,
        }}
        onLoad={() => setLoaded(true)}
        onError={() => setImgErr(true)}
      />
    );
  }

  return (
    <div style={{
      background: bg,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      ...style,
    }}>
      <SourceLogos
        domains={sourceDomains}
        size={(style.width ?? 0) >= 120 ? 28 : 18}
      />
      {category && (
        <span style={{
          fontSize: 9, fontWeight: 800, letterSpacing: '0.1em',
          textTransform: 'uppercase', color: accent,
          fontFamily: 'var(--font-sans)',
        }}>
          {category}
        </span>
      )}
    </div>
  );
}
