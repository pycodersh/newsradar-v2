import { useState, useEffect, useMemo } from 'react';
import { useTopStories } from '../hooks/useTopStories';
import { EDITION } from '../utils/edition';
import TopStoryDetail from './TopStoryDetail';

/* ── Hero Image Library ──────────────────────────────────── */
const HERO_POSITION_OVERRIDES = {};

function makeEntries(folder, count) {
  return Array.from({ length: count }, (_, i) => {
    const src = `/hero/${folder}/${String(i + 1).padStart(2, '0')}.jpg`;
    return { src, position: HERO_POSITION_OVERRIDES[src] || 'center center' };
  });
}

const HERO_LIBRARY = {
  AI:            makeEntries('AI',            14),
  Biotech:       makeEntries('Biotech',       13),
  Climate:       makeEntries('Climate',       20),
  Economy:       makeEntries('Economy',       12),
  Energy:        makeEntries('Energy',        11),
  Finance:       makeEntries('Finance',       11),
  General:       makeEntries('General',       44),
  Military:      makeEntries('Military',      23),
  Politics:      makeEntries('Politics',      20),
  Semiconductor: makeEntries('Semiconductor', 15),
  Space:         makeEntries('Space',         18),
};

const HERO_KEYWORD_MAP = [
  { folder: 'AI',            re: /\b(ai\b|인공지능|chatgpt|gpt|llm|딥러닝|머신러닝|claude|gemini|openai|anthropic|빅테크|알고리즘|자율주행|로봇)/i },
  { folder: 'Semiconductor', re: /\b(반도체|칩\b|chip|tsmc|삼성전자|sk하이닉스|gpu|cpu|엔비디아|인텔|퀄컴|파운드리|웨이퍼)/i },
  { folder: 'Military',      re: /\b(전쟁|군사|국방|미사일|핵\b|nato|나토|우크라|러시아|이란|북한|테러|전투기|항공모함|드론|분쟁|제재)/i },
  { folder: 'Finance',       re: /\b(증시|주가|코스피|나스닥|다우|주식|채권|금융|투자|은행|증권|월가|트레이딩|펀드|etf)/i },
  { folder: 'Economy',       re: /\b(경제|gdp|물가|인플레|금리|관세|무역|수출|수입|성장률|경기|소비|고용|실업)/i },
  { folder: 'Energy',        re: /\b(에너지|원유|석유|가스|lng|배터리|태양광|풍력|재생에너지|탄소|원전|전력|발전소)/i },
  { folder: 'Climate',       re: /\b(기후|탄소중립|환경|온난화|탄소세|넷제로|cop\d+|생태계|가뭄|홍수|태풍)/i },
  { folder: 'Biotech',       re: /\b(바이오|제약|의약|임상|fda|백신|항암|유전자|세포치료|mrna|신약|의료|헬스케어)/i },
  { folder: 'Space',         re: /\b(우주|위성|nasa|spacex|로켓|화성|달\b|발사|천문|망원경|iss|궤도)/i },
  { folder: 'Politics',      re: /\b(정치|대통령|의회|선거|외교|정상회담|백악관|국무부|유엔|g7|g20|정부|정책)/i },
];

function seededRandom(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return (h >>> 0) / 4294967295;
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/* ── Helpers ─────────────────────────────────────────────── */
function fmtEditionNum() {
  const start = new Date('2025-01-01');
  const diff  = Math.floor((Date.now() - start) / 86400000);
  return `NO. ${String(diff).padStart(3, '0')}`;
}

function fmtDate() {
  return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

/* ── HomePage ─────────────────────────────────────────────── */
export default function HomePage({ onImmersive, onNavigate, onRegisterBack }) {
  const { stories, editorsNote, loading, error, refresh } = useTopStories();
  const [selected, setSelected] = useState(null);

  const hasStories = stories.length > 0;
  const lead       = hasStories ? stories[0] : null;
  const tocStories = stories.slice(0, 5);

  useEffect(() => { onImmersive?.(!!selected); }, [selected, onImmersive]);
  useEffect(() => {
    onRegisterBack?.(selected ? () => setSelected(null) : null);
  }, [selected, onRegisterBack]);

  /* Hero image pool — only recompute when lead changes */
  const heroPool = useMemo(() => {
    const text = lead ? `${lead.headline || ''} ${lead.category || ''}` : '';
    const matched = text
      ? HERO_KEYWORD_MAP.filter(k => k.re.test(text)).slice(0, 2).map(k => k.folder)
      : [];
    const folders = [...new Set([...matched, 'General'])];
    const candidates = [];
    for (const f of folders) {
      if (HERO_LIBRARY[f]?.length) candidates.push(...HERO_LIBRARY[f]);
      if (candidates.length >= 20) break;
    }
    return candidates.length ? candidates : Object.values(HERO_LIBRARY).flat();
  }, [lead?.id]);

  const [heroIdx, setHeroIdx] = useState(0);
  useEffect(() => { setHeroIdx(0); }, [lead?.id]);
  useEffect(() => {
    const id = setInterval(() => setHeroIdx(i => (i + 1) % heroPool.length), 10000);
    return () => clearInterval(id);
  }, [heroPool]);

  const [displayEntry, setDisplayEntry] = useState(null);
  const [opacity, setOpacity] = useState(1);
  useEffect(() => {
    const next = heroPool[heroIdx];
    if (!next) return;
    if (!displayEntry) { setDisplayEntry(next); return; }
    if (next.src === displayEntry.src) return;
    setOpacity(0);
    const t = setTimeout(() => { setDisplayEntry(next); setOpacity(1); }, 500);
    return () => clearTimeout(t);
  }, [heroIdx]);

  /* ── Story detail view ── */
  if (selected) {
    return (
      <TopStoryDetail
        story={selected}
        stories={stories}
        onBack={() => setSelected(null)}
        onNavigate={s => {
          setSelected(s);
          document.querySelector('.pager__panel.is-active')?.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="today-wrap fade-up">

      {/* ── Hero image layer ── */}
      <div className="today-hero">
        {displayEntry ? (
          <img
            src={displayEntry.src}
            alt=""
            className="today-hero__img"
            style={{ objectPosition: displayEntry.position, opacity, transition: 'opacity 500ms ease' }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', background: '#1c1814' }} />
        )}
        <div className="today-hero__scrim" />
      </div>

      {/* ── Content ── */}
      <div className="today-content">

        {/* Masthead */}
        <div className="today-masthead">
          <div>
            <div className="today-masthead__brand-tag">AI News Intelligence</div>
            <div className="today-masthead__brand">NewsRadar</div>
          </div>
          <div className="today-masthead__meta">
            <span className="today-masthead__vol">VOL. I · {fmtEditionNum()}</span>
            <span className="today-masthead__date">{fmtDate()}</span>
          </div>
        </div>

        {/* Hero headline block */}
        <div className="today-hero-block">
          <div className="today-story-label">
            {lead?.category || 'TOP STORY'} · TODAY&apos;S EDITION
          </div>

          {loading && !hasStories ? (
            <>
              <div className="today-shimmer-bar" style={{ width: '85%', height: 8, marginBottom: 6 }} />
              <div className="today-shimmer-bar" style={{ width: '60%', height: 8 }} />
            </>
          ) : error && !hasStories ? (
            <p className="today-headline" style={{ fontSize: 'clamp(24px,7vw,40px)' }}>
              기사를 불러오지 못했습니다.
            </p>
          ) : lead ? (
            <>
              <h1 className="today-headline">{lead.headline}</h1>
              {lead.whyItMatters && (
                <p className="today-summary">{lead.whyItMatters}</p>
              )}
            </>
          ) : null}
        </div>

        {/* Divider */}
        <hr className="today-divider" />

        {/* Top stories table of contents */}
        {hasStories && (
          <section>
            <div className="today-toc-label">IN THIS EDITION</div>
            <ol className="today-toc-list">
              {tocStories.map((s, i) => (
                <li key={s.id}>
                  <button className="today-toc-item" onClick={() => setSelected(s)}>
                    <span className="today-toc-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="today-toc-body">
                      {s.category && <span className="today-toc-cat">{s.category}</span>}
                      <span className="today-toc-title">{s.headline}</span>
                      {s.whyItMatters && (
                        <span className="today-toc-sub">{s.whyItMatters}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Error / retry */}
        {(error || (!loading && !hasStories)) && (
          <div style={{ paddingTop: 24 }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.24em', color: '#5a4a38', textTransform: 'uppercase', lineHeight: 1 }}>
              {error ? '뉴스를 불러오지 못했습니다.' : '오늘의 기사를 준비하고 있습니다.'}
              <button
                onClick={refresh}
                style={{ marginLeft: 10, background: 'none', border: 'none', color: 'var(--accent-warm)', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}
              >
                {error ? 'RETRY' : 'REFRESH'}
              </button>
            </p>
          </div>
        )}

        {/* Footer watermark */}
        <div className="today-footer">
          <span className="today-footer-label">NEWSRADAR · DAILY EDITORIAL</span>
          <span className="today-footer-num">01</span>
        </div>

      </div>
    </div>
  );
}
