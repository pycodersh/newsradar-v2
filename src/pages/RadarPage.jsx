import { useState, useRef, useEffect, useCallback, Component } from 'react';
import { createPortal } from 'react-dom';
import { ChevronUp, ChevronDown, Plus } from 'lucide-react';
import CategoryImage from '../components/CategoryImage';
import { normalizeKeyword, getSuggestions, deduplicateKeywords } from '../utils/normalizer';

/* ── Error Boundary ──────────────────────────────────────── */
class RadarErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) {
      return (
        <div className="light-page" style={{ padding: '40px 24px' }}>
          <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: '#8b1a1a', marginBottom: 12 }}>
            MY RADAR 오류
          </p>
          <pre style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {String(this.state.error)}
          </pre>
          <button
            onClick={() => { localStorage.removeItem('nr_keywords_v3'); window.location.reload(); }}
            style={{ marginTop: 16, padding: '10px 18px', fontSize: 11, letterSpacing: '0.14em', fontFamily: 'var(--font-mono)', color: 'white', background: 'var(--accent)', border: 'none', cursor: 'pointer' }}
          >
            데이터 초기화
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ── Helpers ─────────────────────────────────────────────── */
function timeAgo(d) {
  if (!d) return null;
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60)    return '방금 전';
  if (s < 3600)  return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

function fmtDate() {
  return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

const DATE_RANGES = [
  { value: 1,   label: '1일' },
  { value: 3,   label: '3일' },
  { value: 7,   label: '7일' },
  { value: 30,  label: '30일' },
  { value: 90,  label: '3개월' },
  { value: 180, label: '6개월' },
];
function migrateDateRange(v) {
  if (v === 365 || v === 0 || v > 180) return 180;
  return v;
}

const STAGE_LABEL = {
  ORIGIN: '배경', TRIGGER: '직접 원인', CURRENT: '현재', OUTLOOK: '앞으로',
  ESCALATION: '전개', REACTION: '반응', IMPACT: '영향', WATCH: '주목 포인트',
};

/* ── Keyword validation ──────────────────────────────────── */
const OFFICIAL_NAMES = {
  'opec':'OPEC+','opec+':'OPEC+','sp500':'S&P 500','s&p500':'S&P 500','s&p 500':'S&P 500','s&p':'S&P 500',
  'snp500':'S&P 500','sandp500':'S&P 500','brk.b':'BRK.B','brk-b':'BRK.B','brkb':'BRK.B',
  'c++':'C++','c#':'C#','f#':'F#','at&t':'AT&T','att':'AT&T',
  'openai':'OpenAI','open ai':'OpenAI','chatgpt':'ChatGPT','chat gpt':'ChatGPT',
  'gpt4':'GPT-4','gpt-4':'GPT-4','gpt 4':'GPT-4','gpt4o':'GPT-4o','gpt-4o':'GPT-4o',
  'nvidia':'NVIDIA','nvda':'NVIDIA','tesla':'Tesla','tsla':'Tesla',
  'spacex':'SpaceX','space x':'SpaceX','microsoft':'Microsoft','msft':'Microsoft',
  'apple':'Apple','aapl':'Apple','google':'Google','googl':'Google',
  'alphabet':'Alphabet','amazon':'Amazon','amzn':'Amazon','meta':'Meta','anthropic':'Anthropic',
  'naturecell':'NatureCell','jointstem':'JointStem','bhp':'BHP','bhp-billiton':'BHP-Billiton',
  'fda':'FDA','who':'WHO','nato':'NATO','un':'UN','imf':'IMF','wto':'WTO','g7':'G7','g20':'G20',
  'samsung':'삼성','삼성전자':'삼성전자','hyundai':'현대','kakao':'카카오','naver':'네이버',
  'bitcoin':'Bitcoin','btc':'Bitcoin','ethereum':'Ethereum','eth':'Ethereum',
};
const TYPO_MAP = {
  '이람':'이란','이란ㄴ':'이란','이아란':'이란','트럼푸':'트럼프','트럼ㅍ':'트럼프',
  '네이처셀ㄹ':'네이처셀','nvidiaa':'NVIDIA','nvdia':'NVIDIA','nvidea':'NVIDIA',
  'openaii':'OpenAI','opanai':'OpenAI','opneai':'OpenAI','spacexx':'SpaceX',
  'elonmust':'Elon Musk','elonmusk':'Elon Musk','teslla':'Tesla','teslaa':'Tesla',
  'samsong':'삼성','삼ㅅ성':'삼성','bitcoinn':'Bitcoin','bitcon':'Bitcoin',
  'microsft':'Microsoft','mircosoft':'Microsoft',
};
const ABSOLUTE_FORBIDDEN_RE = /[;:|\\/<>(){}\[\]~^%$@!?*="'`，]/;
const OPERATOR_RE = /[a-zA-Z가-힣0-9]{2,}\s*[+&]\s*[a-zA-Z가-힣0-9]{2,}/;

function validateKeyword(value) {
  const raw = value.trim();
  if (!raw) return { valid: false, reason: 'empty' };
  const isKoreanChar = /^[가-힣]$/.test(raw);
  if (raw.length < 2 && !isKoreanChar) return { valid: false, reason: 'too_short' };
  if (raw.length > 30) return { valid: false, reason: 'too_long' };
  if (ABSOLUTE_FORBIDDEN_RE.test(raw)) return { valid: false, reason: 'special' };
  const official = OFFICIAL_NAMES[raw.toLowerCase()];
  if (official) return { valid: true, normalized: official };
  if (/\s/.test(raw)) return { valid: false, reason: 'space' };
  if (OPERATOR_RE.test(raw)) return { valid: false, reason: 'operator' };
  if (/^\d+$/.test(raw)) return { valid: false, reason: 'number_only' };
  if (/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(raw)) return { valid: false, reason: 'meaningless' };
  if (/(.)\1{4,}/.test(raw)) return { valid: false, reason: 'meaningless' };
  if (/^[a-zA-Z]{6,}$/.test(raw) && !/[aeiouAEIOU]/.test(raw)) return { valid: false, reason: 'meaningless' };
  const suggestion = TYPO_MAP[raw.toLowerCase()] || TYPO_MAP[raw];
  if (suggestion) return { valid: false, reason: 'typo', suggestion };
  return { valid: true };
}
const VALIDATION_MSG = {
  too_short:'키워드를 하나씩 정확히 입력해 주세요.',
  too_long:'키워드는 30자 이하로 입력해 주세요.',
  space:'공백 없이 하나의 키워드만 입력해 주세요.',
  special:'사용할 수 없는 문자가 포함되어 있어요.',
  operator:'키워드는 하나씩 입력해 주세요.',
  number_only:'키워드를 하나씩 정확히 입력해 주세요.',
  meaningless:'의미 없는 입력으로 보여요.',
};

/* ── TagInput ────────────────────────────────────────────── */
function TagInput({ tags, onChange, existingLabels = [] }) {
  const [input, setInput]       = useState('');
  const [suggs, setSuggs]       = useState([]);
  const [focused, setFocused]   = useState(false);
  const [hint, setHint]         = useState('');
  const [hintType, setHintType] = useState('error');
  const [typoSugg, setTypoSugg] = useState(null);
  const inputRef = useRef(null);
  const MAX_TAGS = 5;

  const setError  = (msg) => { setHint(msg); setHintType('error'); };
  const clearHint = ()    => { setHint(''); setHintType('error'); };

  const addTag = (word) => {
    if (tags.length >= MAX_TAGS) { setError('키워드는 최대 5개까지 추가할 수 있습니다.'); return; }
    if (tags.some(t => t.toLowerCase() === word.toLowerCase())) { setInput(''); clearHint(); return; }
    onChange([...tags, word]);
    setInput(''); setSuggs([]); clearHint(); setTypoSugg(null);
  };

  const commitTag = (raw) => {
    const word = normalizeKeyword(raw.trim());
    if (!word) return;
    const result = validateKeyword(word);
    if (!result.valid) {
      if (result.reason === 'typo') {
        setTypoSugg({ original: word, suggestion: result.suggestion });
        setSuggs([]);
      } else {
        setError(VALIDATION_MSG[result.reason] || '키워드를 하나씩 정확히 입력해 주세요.');
      }
      return;
    }
    addTag(result.normalized || word);
  };

  const removeTag = (i) => onChange(tags.filter((_, idx) => idx !== i));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && input.trim()) { e.preventDefault(); if (!typoSugg) commitTag(input); }
    else if (e.key === 'Backspace' && !input && tags.length) removeTag(tags.length - 1);
    else if (e.key === 'Escape' && typoSugg) setTypoSugg(null);
  };

  const handleChange = (e) => {
    const raw = e.target.value;
    setTypoSugg(null);
    if (ABSOLUTE_FORBIDDEN_RE.test(raw)) { setError('사용할 수 없는 문자가 포함되어 있어요.'); return; }
    clearHint();
    const val = raw.slice(0, 30);
    setInput(val);
    setSuggs(getSuggestions(val, [...existingLabels, ...tags]));
  };

  const handleBlur = () => {
    setTimeout(() => {
      setFocused(false); setSuggs([]);
      if (input.trim() && !typoSugg) commitTag(input);
    }, 160);
  };

  const pickSugg = (s) => {
    if (tags.length < MAX_TAGS && !tags.some(t => t.toLowerCase() === s.toLowerCase())) onChange([...tags, s]);
    setInput(''); setSuggs([]); clearHint();
    inputRef.current?.focus();
  };

  const full = tags.length >= MAX_TAGS;

  return (
    <div style={{ position: 'relative' }}>
      {/* Tags */}
      {tags.length > 0 && (
        <div className="create-card__tags" style={{ marginBottom: 8 }}>
          {tags.map((tag, i) => (
            <span key={i} className="create-card__tag create-card__tag--active">
              {tag}
              <button type="button" className="create-card__tag-remove"
                onMouseDown={e => { e.preventDefault(); removeTag(i); }}
                aria-label={`${tag} 제거`}>×</button>
            </span>
          ))}
        </div>
      )}
      {/* Input */}
      {!full && (
        <input
          ref={inputRef}
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => { setFocused(true); setSuggs(getSuggestions(input, [...existingLabels, ...tags])); }}
          onBlur={handleBlur}
          placeholder={tags.length === 0 ? '예) Claude 입력 후 Enter' : '키워드 추가…'}
          maxLength={30}
          className="create-card__input"
          style={typoSugg ? { borderBottom: '1px solid var(--accent)' } : undefined}
        />
      )}

      {/* Typo suggestion */}
      {typoSugg && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: 'rgba(139,26,44,0.05)', border: '1px solid rgba(139,26,44,0.2)' }} className="fade-up">
          <p style={{ fontSize: 12, color: 'var(--fg)', fontFamily: 'var(--font-sans)', marginBottom: 8 }}>
            혹시 <strong style={{ color: 'var(--accent)' }}>'{typoSugg.suggestion}'</strong>을(를) 의미하셨나요?
          </p>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => { addTag(typoSugg.suggestion); setTypoSugg(null); }}
              style={{ padding: '5px 10px', fontSize: 10, letterSpacing: '0.1em', fontFamily: 'var(--font-mono)', color: 'white', background: 'var(--accent)', border: 'none', cursor: 'pointer' }}>
              {typoSugg.suggestion}으로 추가
            </button>
            <button type="button" onClick={() => { setTypoSugg(null); inputRef.current?.focus(); }}
              style={{ padding: '5px 8px', fontSize: 10, letterSpacing: '0.1em', fontFamily: 'var(--font-mono)', color: 'var(--muted)', background: 'none', border: '1px solid var(--border)', cursor: 'pointer' }}>
              직접 수정
            </button>
          </div>
        </div>
      )}

      {/* Hint / counter */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
        <p style={{ fontSize: 10, color: hint ? '#8b1a1a' : 'var(--muted)', fontFamily: 'var(--font-sans)' }}>
          {hint || (full ? '최대 5개 키워드 등록 완료' : '키워드를 하나씩 입력하세요')}
        </p>
        <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: full ? 'var(--accent)' : 'var(--muted)' }}>
          {tags.length}/{MAX_TAGS}
        </span>
      </div>

      {/* Autocomplete */}
      {focused && suggs.length > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 2, zIndex: 200, background: 'var(--card)', border: '1px solid var(--border)', overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }}>
          {suggs.map(s => (
            <button key={s} type="button" onMouseDown={() => pickSugg(s)}
              style={{ display: 'block', width: '100%', padding: '10px 14px', textAlign: 'left', fontSize: 13, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'none', border: 'none', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg)'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >{s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── BriefDetail — Light Editorial ──────────────────────── */
function RelatedArticles({ articles }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? articles.slice(0, 10) : articles.slice(0, 3);

  return (
    <>
      <p className="brief-detail__section-label">RELATED ARTICLES</p>
      <div className="brief-detail__articles">
        {shown.map((art, i) => (
          <a key={art.link || i} href={art.link} target="_blank" rel="noopener noreferrer" className="brief-detail__article">
            <span className="brief-detail__article-source">{art.source}</span>
            <span className="brief-detail__article-title">{art.title}</span>
          </a>
        ))}
      </div>
      {articles.length > 3 && (
        <button onClick={() => setExpanded(v => !v)}
          style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 12, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.14em', color: 'var(--muted)', textTransform: 'uppercase' }}>
          {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {expanded ? '접기' : `더보기 (${articles.length - 3}개)`}
        </button>
      )}
    </>
  );
}

function BriefDetail({ brief, onBack, onClearNewUpdate }) {
  useEffect(() => { if (brief.hasNewUpdate) onClearNewUpdate?.(brief.id); }, [brief.id]);

  const sentences = brief.summary ? brief.summary.split(/(?<=\. )/) : [];
  const mid = Math.ceil(sentences.length / 2);

  return (
    <div className="brief-detail fade-up">
      <button className="brief-detail__back" onClick={onBack}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        MY RADAR
      </button>

      {/* Cover Hero */}
      <div style={{ position: 'relative', height: 'clamp(200px, 44vw, 300px)', overflow: 'hidden', background: 'var(--card)' }}>
        <CategoryImage imageUrl={brief.imageUrl} category={brief.category} sourceDomains={brief.sourceDomains} style={{ width: '100%', height: '100%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 40%, rgba(26,21,18,0.7) 100%)' }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 var(--px) 20px' }}>
          {brief.category && (
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '7.5px', letterSpacing: '0.4em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)', marginBottom: 6, lineHeight: 1 }}>
              {brief.category}
            </p>
          )}
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(20px,5.5vw,30px)', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.1, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
            {brief.headline || brief.label}
          </h1>
        </div>
      </div>

      <div className="brief-detail__body">

        {/* Key Points */}
        {brief.keyPoints?.length > 0 && (
          <>
            <p className="brief-detail__section-label" style={{ marginTop: 0 }}>KEY POINTS</p>
            <ul className="brief-detail__keypoints">
              {brief.keyPoints.slice(0, 3).map((pt, i) => (
                <li key={i} className="brief-detail__keypoint">
                  <span className="brief-detail__keypoint-dot" />
                  <span className="brief-detail__keypoint-text">{pt}</span>
                </li>
              ))}
            </ul>
            <div className="brief-detail__divider" />
          </>
        )}

        {/* Summary */}
        {brief.summary && (
          <>
            <p className="brief-detail__section-label">AI SUMMARY</p>
            {brief.conclusion && (
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(16px,4vw,22px)', fontWeight: 700, color: 'var(--fg)', lineHeight: 1.35, marginBottom: 16, letterSpacing: '-0.02em' }}>
                {brief.conclusion}
              </h2>
            )}
            <div className="brief-detail__summary">
              {sentences.length >= 4 ? (
                <>
                  <p>{sentences.slice(0, mid).join('')}</p>
                  <p>{sentences.slice(mid).join('')}</p>
                </>
              ) : (
                <p>{brief.summary}</p>
              )}
            </div>
            <div className="brief-detail__divider" />
          </>
        )}

        {/* Timeline */}
        {brief.timeline?.length > 0 && (
          <>
            <p className="brief-detail__section-label">TIMELINE</p>
            <div style={{ display: 'flex', flexDirection: 'column', paddingLeft: 16, borderLeft: '1px solid var(--border)' }}>
              {brief.timeline.map((ev, i) => {
                const isCurrent = ev.stage === 'CURRENT';
                return (
                  <div key={i} style={{ paddingBottom: i < brief.timeline.length - 1 ? 18 : 0, paddingLeft: 14, position: 'relative' }}>
                    <div style={{ position: 'absolute', left: -19, top: 4, width: isCurrent ? 8 : 6, height: isCurrent ? 8 : 6, borderRadius: '50%', background: isCurrent ? 'var(--accent)' : 'var(--border)', border: isCurrent ? '1px solid var(--accent)' : '1px solid var(--muted)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 3 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 7, letterSpacing: '0.2em', textTransform: 'uppercase', color: isCurrent ? 'var(--accent)' : 'var(--muted)' }}>
                        {STAGE_LABEL[ev.stage] || ev.stage}
                      </span>
                      {ev.date && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 7, color: 'var(--muted)', flexShrink: 0 }}>{ev.date}</span>}
                    </div>
                    <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, color: isCurrent ? 'var(--fg)' : 'rgba(26,21,18,0.7)', marginBottom: 3, lineHeight: 1.3 }}>{ev.title}</p>
                    {ev.description && (
                      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--muted)', lineHeight: 1.55 }}>{ev.description.replace(/\s{2,}/g, ' ').trim()}</p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="brief-detail__divider" />
          </>
        )}

        {/* Related articles */}
        {brief.articles?.length > 0 && <RelatedArticles articles={brief.articles} />}
      </div>
    </div>
  );
}

/* ── Delete Modal ────────────────────────────────────────── */
function DeleteModal({ onConfirm, onCancel }) {
  const [deleting, setDeleting] = useState(false);
  const [err, setErr]           = useState('');

  const handleConfirm = async () => {
    setDeleting(true); setErr('');
    try { await onConfirm(); }
    catch { setDeleting(false); setErr('삭제하지 못했어요. 다시 시도해 주세요.'); }
  };

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px', backdropFilter: 'blur(4px)' }}>
      <div style={{ width: '100%', maxWidth: 300, background: 'var(--bg)', border: '1px solid var(--border)', padding: '24px 20px 20px' }} className="fade-up">
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--fg)', marginBottom: 6 }}>Radar 삭제</p>
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--muted)', lineHeight: 1.65, marginBottom: 20 }}>이 키워드 추적과 생성된 브리프가 함께 삭제됩니다.</p>
        {err && <p style={{ fontSize: 11, color: '#8b1a1a', fontFamily: 'var(--font-sans)', marginBottom: 10 }}>{err}</p>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onCancel} disabled={deleting} style={{ flex: 1, padding: '12px 0', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)', background: 'none', border: '1px solid var(--border)', cursor: 'pointer' }}>취소</button>
          <button onClick={handleConfirm} disabled={deleting} style={{ flex: 1, padding: '12px 0', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#fff', background: deleting ? 'rgba(139,26,44,0.4)' : 'var(--accent)', border: 'none', cursor: deleting ? 'default' : 'pointer' }}>
            {deleting ? '삭제 중…' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Edit form ───────────────────────────────────────────── */
function EditRadarForm({ keyword, onSubmit, onCancel, existingLabels }) {
  const [tags, setTags] = useState(() => {
    const kws = Array.isArray(keyword.keywords) ? keyword.keywords
      : typeof keyword.keywords === 'string' ? [keyword.keywords]
      : typeof keyword.label === 'string' ? [keyword.label] : [];
    return kws.flatMap(k => (typeof k === 'string' ? k.split(/\s*[+,]\s*/) : [])).filter(Boolean);
  });
  const [dateRange, setDateRange] = useState(migrateDateRange(keyword.dateRange || 30));
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const valid = deduplicateKeywords(tags);
    if (!valid.length) { setError('키워드를 하나 이상 입력하세요'); return; }
    onSubmit({ keywords: valid, dateRange });
  };

  return (
    <div style={{ padding: '16px', background: 'var(--bg)', border: '1px solid var(--border)', marginTop: 8 }} className="fade-up">
      <p style={{ fontFamily: 'var(--font-mono)', fontSize: 7, letterSpacing: '0.36em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 12 }}>KEYWORD EDIT</p>
      <form onSubmit={handleSubmit} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}>
        <div style={{ marginBottom: 12 }}>
          <TagInput tags={tags} onChange={setTags} existingLabels={existingLabels.filter(l => l !== keyword.label)} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {DATE_RANGES.map(({ value, label }) => (
            <button key={value} type="button" onClick={() => setDateRange(value)}
              className={`create-card__range${dateRange === value ? ' create-card__range--active' : ''}`}>
              {label}
            </button>
          ))}
        </div>
        {error && <p style={{ fontSize: 11, color: '#8b1a1a', fontFamily: 'var(--font-sans)', marginBottom: 10 }}>{error}</p>}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" style={{ flex: 1, padding: '11px 0', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#fff', background: tags.length ? 'var(--accent)' : 'var(--border)', border: 'none', cursor: tags.length ? 'pointer' : 'default' }}>
            다시 생성
          </button>
          <button type="button" onClick={onCancel} style={{ padding: '11px 12px', fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', background: 'none', border: '1px solid var(--border)', cursor: 'pointer' }}>
            취소
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Ellipsis Menu ───────────────────────────────────────── */
function EllipsisMenu({ onDelete, onEdit }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button"
        onClick={e => { e.stopPropagation(); setOpen(v => !v); }}
        style={{ width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: 16, transition: 'color var(--dur)' }}
        onMouseEnter={e => e.currentTarget.style.color = 'var(--fg)'}
        onMouseLeave={e => e.currentTarget.style.color = 'var(--muted)'}
      >⋯</button>
      {open && (
        <div style={{ position: 'absolute', top: '110%', right: 0, zIndex: 200, background: 'var(--card)', border: '1px solid var(--border)', minWidth: 100, overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }}>
          {[{ label: '수정', action: onEdit, danger: false }, { label: '삭제', action: onDelete, danger: true }].map(({ label, action, danger }) => (
            <button key={label} type="button" onClick={e => { e.stopPropagation(); action?.(); setOpen(false); }}
              style={{ display: 'block', width: '100%', padding: '11px 14px', textAlign: 'left', fontFamily: 'var(--font-sans)', fontSize: 12, color: danger ? 'var(--accent)' : 'var(--fg)', background: 'none', border: 'none', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg)'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── ActiveRadarCard ─────────────────────────────────────── */
function ActiveRadarCard({ keyword, brief, generating, updatingIds, onGenerate, onDelete, onOpen, onDeleteBrief, onEdit, existingLabels }) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState(false);

  const isGenerating = generating === keyword.id;
  const isTracking   = brief && updatingIds?.has(brief.id);
  const kwStatus     = keyword.status ?? (brief ? 'active' : 'idle');
  const isFailed     = kwStatus === 'failed' || kwStatus === 'empty';
  const isActive     = !!brief && !isFailed;
  const isNew        = isActive && !!brief.hasNewUpdate;
  const lastChecked  = timeAgo(brief?.updatedAt || brief?.generatedAt);

  const rawKws    = Array.isArray(keyword.keywords) ? keyword.keywords : typeof keyword.keywords === 'string' ? [keyword.keywords] : typeof keyword.label === 'string' ? [keyword.label] : ['(알 수 없음)'];
  const kwTags    = rawKws.flatMap(k => typeof k === 'string' ? k.split(/\s*[+,]\s*/) : []).filter(Boolean);
  const TITLE_CHAR_LIMIT = 13;
  const editionTitle = (() => {
    let shown = 0, chars = 0;
    for (const kw of kwTags) {
      const added = (shown > 0 ? 3 : 0) + kw.length;
      if (shown > 0 && chars + added > TITLE_CHAR_LIMIT) break;
      chars += added; shown++;
    }
    if (shown === 0) shown = 1;
    return shown >= kwTags.length ? kwTags.join(' · ') : kwTags.slice(0, shown).join(' · ') + ` 외 ${kwTags.length - shown}`;
  })();

  const doDelete   = () => { if (brief) onDeleteBrief(brief.id); onDelete(keyword.id); };
  const handleEdit = (updates) => { onEdit(keyword.id, updates); setEditing(false); };

  const summaryText = (() => {
    if (!brief?.summary) return null;
    const clean = brief.summary.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (clean.length <= 120) return clean;
    const sub = clean.slice(0, 120);
    const lastEnd = Math.max(sub.lastIndexOf('. '), sub.lastIndexOf('다. '), sub.lastIndexOf('다.'));
    if (lastEnd > 50) return clean.slice(0, lastEnd + (clean[lastEnd] === '.' ? 1 : 2)).trimEnd();
    return sub.trimEnd() + '…';
  })();

  const handleCardClick = (e) => {
    if (e.defaultPrevented) return;
    if (isActive) onOpen(brief);
    else if (isFailed) setEditing(true);
    else if (!isGenerating) onGenerate(keyword);
  };

  if (editing) {
    return (
      <div>
        <EditRadarForm keyword={keyword} onSubmit={handleEdit} onCancel={() => setEditing(false)} existingLabels={existingLabels} />
        {showModal && createPortal(<DeleteModal onConfirm={doDelete} onCancel={() => setShowModal(false)} />, document.body)}
      </div>
    );
  }

  /* Badge status */
  let badgeClass = 'radar-badge--active';
  let badgeText  = 'ACTIVE';
  if (isGenerating) { badgeClass = 'radar-badge--updating'; badgeText = 'GENERATING'; }
  else if (isTracking) { badgeClass = 'radar-badge--updating'; badgeText = 'UPDATING'; }
  else if (isFailed) { badgeClass = 'radar-badge--failed'; badgeText = 'ERROR'; }
  else if (isNew) { badgeClass = 'radar-badge--new'; badgeText = 'NEW'; }
  else if (!brief) { badgeClass = 'radar-badge--updating'; badgeText = 'PENDING'; }

  return (
    <div className="radar-card" style={{ cursor: 'pointer', position: 'relative' }}>
      {/* Cover image */}
      {isActive && (
        <div className="radar-card__img-wrap">
          <CategoryImage imageUrl={brief.imageUrl} category={brief.category} sourceDomains={brief.sourceDomains} style={{ width: '100%', height: '100%' }} />
          <div className="radar-card__img-scrim" />
          {brief.category && <span className="radar-card__img-tag">{brief.category}</span>}
        </div>
      )}

      {/* Body */}
      <div className="radar-card__body">
        {/* Generating overlay */}
        {isGenerating && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '32px 0', color: 'var(--muted)' }}>
            <span className="spinner" />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase' }}>분석 중</span>
          </div>
        )}

        {!isGenerating && (
          <div className="radar-card__header" onClick={handleCardClick}>
            {/* Title + badge */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 className="radar-card__title">{editionTitle}</h3>
              {summaryText && (
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.6, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {summaryText}
                </p>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
              <span className={`radar-badge ${badgeClass}`}>
                <span className="radar-badge-dot" />
                {badgeText}
              </span>
              {isNew && <span className="new-badge">NEW</span>}
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      {isActive && (
        <div className="radar-card__stats">
          <div className="radar-card__stat">
            <div className="radar-card__stat-val">{brief.articles?.length || 0}</div>
            <div className="radar-card__stat-label">ARTICLES</div>
          </div>
          <div className="radar-card__stat">
            <div className="radar-card__stat-val">{brief.keyPoints?.length || 0}</div>
            <div className="radar-card__stat-label">KEY PTS</div>
          </div>
          <div className="radar-card__stat">
            <div className="radar-card__stat-val">{lastChecked ? lastChecked.replace(' 전', '') : '—'}</div>
            <div className="radar-card__stat-label">UPDATED</div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="radar-card__actions">
        {isActive && (
          <button className="radar-card__action-btn radar-card__action-btn--primary" onClick={() => onOpen(brief)}>
            OPEN BRIEF
          </button>
        )}
        {!isActive && !isGenerating && (
          <button className="radar-card__action-btn radar-card__action-btn--primary" onClick={() => onGenerate(keyword)}>
            {isFailed ? '재시도' : 'GENERATE'}
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', borderLeft: '1px solid var(--border)', padding: '0 4px' }}
          onClick={e => { e.preventDefault(); e.stopPropagation(); }}>
          <EllipsisMenu onEdit={() => setEditing(true)} onDelete={() => setShowModal(true)} />
        </div>
      </div>

      {showModal && createPortal(<DeleteModal onConfirm={doDelete} onCancel={() => setShowModal(false)} />, document.body)}
    </div>
  );
}

/* ── CreateEditionCard ───────────────────────────────────── */
const EXAMPLE_SETS = [
  'Tesla','OpenAI','SpaceX','NVIDIA','FDA','Trump','이란','반도체','테슬라',
];

function CreateEditionCard({ keywords, pendingQueue = [], onSubmit, onRemovePending, onGenerate }) {
  const [tags, setTags]           = useState([]);
  const [dateRange, setDateRange] = useState(30);
  const [error, setError]         = useState('');

  const MAX_RADARS     = 5;
  const safeKws        = Array.isArray(keywords) ? keywords.filter(Boolean) : [];
  const existingLabels = safeKws.map(k => k?.label ?? '');

  const handleSubmit = (e) => {
    e.preventDefault();
    const valid = deduplicateKeywords(tags);
    if (!valid.length) { setError('키워드를 하나 이상 입력하세요'); return; }
    if (safeKws.length + pendingQueue.length >= MAX_RADARS) { setError(`Radar는 최대 ${MAX_RADARS}개까지 등록 가능합니다`); return; }
    const label = valid.join(' + ');
    if (safeKws.some(k => (k?.label ?? '').toLowerCase() === label.toLowerCase())) { setError('이미 등록된 키워드 조합입니다'); return; }
    if (pendingQueue.some(p => p.label.toLowerCase() === label.toLowerCase())) { setError('대기 목록에 이미 있는 키워드입니다'); return; }
    onSubmit({ keywords: valid, dateRange });
    setTags([]); setDateRange(30); setError('');
  };

  return (
    <div className="create-card">
      {/* Keyword input */}
      <div className="create-card__row">
        <div className="create-card__row-label">KEYWORD</div>
        <TagInput tags={tags} onChange={setTags} existingLabels={existingLabels} />
        {/* Quick pick */}
        {tags.length === 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {EXAMPLE_SETS.map(ex => (
              <button key={ex} type="button" className="create-card__tag"
                onClick={() => setTags([ex])}>
                {ex}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Date range */}
      <div className="create-card__row">
        <div className="create-card__row-label">SEARCH RANGE</div>
        <div className="create-card__ranges">
          {DATE_RANGES.map(({ value, label }) => (
            <button key={value} type="button"
              className={`create-card__range${dateRange === value ? ' create-card__range--active' : ''}`}
              onClick={() => setDateRange(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px' }}>
          <p className="error-box">{error}</p>
        </div>
      )}

      {/* CTA */}
      <button type="button" className="cta-btn cta-btn--accent" disabled={!tags.length}
        onClick={handleSubmit}>
        {!tags.length ? 'ENTER KEYWORD' : 'CREATE EDITION'}
      </button>

      {/* Pending queue */}
      {pendingQueue.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border)' }}>
          {pendingQueue.map((item) => (
            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 600, color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</p>
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 8, color: 'var(--muted)', marginTop: 2 }}>최근 {item.dateRange}일</p>
              </div>
              {item.status === 'generating' ? (
                <span className="spinner" style={{ color: 'var(--accent)' }} />
              ) : (
                <button type="button" onClick={() => onGenerate(item)}
                  style={{ padding: '6px 12px', fontFamily: 'var(--font-mono)', fontSize: 8, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'white', background: 'var(--accent)', border: 'none', cursor: 'pointer' }}>
                  생성
                </button>
              )}
              {item.status !== 'generating' && (
                <button type="button" onClick={() => onRemovePending(item.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: 14, lineHeight: 1, padding: 2 }}>
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── RadarPage Main ──────────────────────────────────────── */
const CAROUSEL_TABS = [
  { label: 'ACTIVE RADAR', idx: 0 },
  { label: 'CREATE EDITION', idx: 1 },
];

function RadarPage({ keywords, briefs, onAdd, onRemove, onGenerate, generating, onDeleteBrief, updatingIds, onClearNewUpdate, onUpdateKeyword, onImmersive, onRegisterBack }) {
  const [selectedBrief, setSelectedBrief] = useState(null);
  const [carouselIdx, setCarouselIdx]     = useState(0);
  const [dragX, setDragX]                 = useState(0);
  const [dragging, setDragging]           = useState(false);
  const [pendingQueue, setPendingQueue]   = useState(() => {
    try { return JSON.parse(localStorage.getItem('nr_pending_queue') || '[]').map(i => ({ ...i, status: i.status === 'generating' ? 'waiting' : i.status })); }
    catch { return []; }
  });

  useEffect(() => {
    try { localStorage.setItem('nr_pending_queue', JSON.stringify(pendingQueue)); } catch {}
  }, [pendingQueue]);

  const carouselRef = useRef(null);
  const touchStart  = useRef(null);
  const touchAxis   = useRef(null);
  const idxRef      = useRef(carouselIdx);
  idxRef.current = carouselIdx;

  const goCarousel = useCallback((i) => setCarouselIdx(Math.max(0, Math.min(1, i))), []);

  useEffect(() => { onImmersive?.(!!selectedBrief); }, [selectedBrief, onImmersive]);
  useEffect(() => {
    onRegisterBack?.(selectedBrief ? () => setSelectedBrief(null) : null);
  }, [selectedBrief, onRegisterBack]);

  if (selectedBrief) {
    const fresh = briefs.find(b => b.id === selectedBrief.id) || selectedBrief;
    return <BriefDetail brief={fresh} onBack={() => setSelectedBrief(null)} onClearNewUpdate={onClearNewUpdate} />;
  }

  const handleGenerate = async (kw) => {
    onUpdateKeyword?.(kw.id, { status: 'pending', error: null });
    const result = await onGenerate(kw);
    if (result?.brief) { onUpdateKeyword?.(kw.id, { status: 'active', error: null }); setSelectedBrief(result.brief); }
    else if (result?.error) { onUpdateKeyword?.(kw.id, { status: 'failed', error: result.error }); }
  };

  const addToPending = useCallback((kw) => {
    const label = kw.keywords.join(' · ');
    setPendingQueue(q => [...q, { id: `pq-${Date.now()}`, ...kw, label, status: 'waiting', error: null }]);
  }, []);

  const removePending = useCallback((id) => {
    setPendingQueue(q => q.filter(item => item.id !== id));
  }, []);

  const handleGenerateFromPending = useCallback(async (item) => {
    setPendingQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'generating', error: null } : i));
    const newKw = onAdd({ keywords: item.keywords, dateRange: item.dateRange });
    if (!newKw) { setPendingQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'failed', error: '이미 등록된 키워드입니다' } : i)); return; }
    onUpdateKeyword?.(newKw.id, { status: 'pending', error: null });
    const result = await onGenerate(newKw);
    if (result?.brief) {
      onUpdateKeyword?.(newKw.id, { status: 'active', error: null });
      setPendingQueue(q => q.filter(i => i.id !== item.id));
      goCarousel(0);
    } else {
      onRemove?.(newKw.id);
      setPendingQueue(q => q.map(i => i.id === item.id ? { ...i, status: 'failed', error: result?.error || '브리프 생성에 실패했습니다' } : i));
    }
  }, [onAdd, onRemove, onGenerate, onUpdateKeyword, goCarousel]);

  const handleEdit = async (kwId, updates) => {
    const kw = keywords.find(k => k.id === kwId);
    if (!kw) return;
    const newKw = { ...kw, ...updates, label: updates.keywords.join(' + '), status: 'pending', error: null };
    onUpdateKeyword?.(kwId, { keywords: updates.keywords, dateRange: updates.dateRange, label: newKw.label, status: 'pending', error: null });
    const oldBrief = briefs.find(b => b.keywordId === kwId);
    if (oldBrief) onDeleteBrief(oldBrief.id);
    const result = await onGenerate(newKw);
    if (result?.brief) { onUpdateKeyword?.(kwId, { status: 'active', error: null }); setSelectedBrief(result.brief); }
    else if (result?.error) { onUpdateKeyword?.(kwId, { status: 'failed', error: result.error }); }
  };

  /* Carousel swipe */
  const onTouchStart = (e) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    touchAxis.current  = null;
  };
  const onTouchMove = (e) => {
    e.stopPropagation();
    if (!touchStart.current) return;
    const dx = e.touches[0].clientX - touchStart.current.x;
    const dy = e.touches[0].clientY - touchStart.current.y;
    if (touchAxis.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8))
      touchAxis.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (touchAxis.current === 'x') {
      const idx = idxRef.current;
      let d = dx;
      if ((idx === 0 && dx > 0) || (idx === 1 && dx < 0)) d = dx * 0.3;
      if (!dragging) setDragging(true);
      setDragX(d);
    }
  };
  const onTouchEnd = (e) => {
    e.stopPropagation();
    if (touchAxis.current === 'x') {
      const w = carouselRef.current?.offsetWidth || window.innerWidth;
      if (dragX < -w * 0.2) goCarousel(idxRef.current + 1);
      else if (dragX > w * 0.2) goCarousel(idxRef.current - 1);
    }
    setDragging(false); setDragX(0);
    touchStart.current = null; touchAxis.current = null;
  };

  const MAX_RADARS     = 5;
  const safeKeywords   = Array.isArray(keywords) ? keywords : [];
  const safeBriefs     = Array.isArray(briefs) ? briefs : [];
  const canAdd         = safeKeywords.length < MAX_RADARS;
  const existingLabels = safeKeywords.map(k => k.label ?? '');

  const trackStyle = {
    display: 'flex', width: '200%',
    transform: `translate3d(calc(${-carouselIdx * 50}% + ${dragX}px), 0, 0)`,
    transition: dragging ? 'none' : 'transform 280ms cubic-bezier(0.16,1,0.3,1)',
  };

  return (
    <div className="light-page fade-up">

      {/* ── Page Header ── */}
      <div className="page-header">
        {/* Masthead */}
        <div className="page-header__masthead">
          <div>
            <div className="page-header__brand-tag">AI News Intelligence</div>
            <div className="page-header__brand">NewsRadar</div>
          </div>
          <div className="page-header__meta">
            <span className="page-header__vol">VOL. I</span>
            <span className="page-header__date">{fmtDate()}</span>
          </div>
        </div>
        {/* Title + page num */}
        <div className="page-header__title-row">
          <span className="page-header__num">02</span>
          <div className="page-header__title-block">
            <h1 className="page-header__title">MY RADAR</h1>
            <p className="page-header__subtitle">Editor's Desk · Tracking {safeKeywords.length}/{MAX_RADARS} Issues</p>
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="radar-body">

        {/* Tab bar */}
        <div>
          <div style={{ display: 'flex' }}>
            {CAROUSEL_TABS.map(({ label, idx }) => (
              <button key={idx} type="button" onClick={() => goCarousel(idx)}
                style={{
                  flex: 1, padding: '10px 0',
                  fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.18em',
                  textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer',
                  color: carouselIdx === idx ? 'var(--fg)' : 'var(--muted)',
                  borderBottom: `2px solid ${carouselIdx === idx ? 'var(--fg)' : 'var(--border)'}`,
                  transition: 'color var(--dur), border-color var(--dur)',
                }}>{label}</button>
            ))}
          </div>
        </div>

        {/* Carousel */}
        <div ref={carouselRef} style={{ overflow: 'hidden', touchAction: 'pan-y' }}
          onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
          <div style={trackStyle}>

            {/* SLIDE 0 — Active Radar */}
            <div style={{ width: '50%', minWidth: '50%', paddingTop: 4 }}>
              {safeKeywords.length === 0 ? (
                <div className="radar-empty">
                  <p className="radar-empty__text">
                    아직 발행한 Edition이 없습니다.{' '}
                    <button type="button" className="radar-empty__link" onClick={() => goCarousel(1)}>
                      첫 이슈를 등록해보세요
                    </button>
                  </p>
                </div>
              ) : (
                <div>
                  <div className="radar-section-row" style={{ marginBottom: 12 }}>
                    <span className="radar-section-label">RADAR FEED</span>
                    <span className="radar-section-count">{safeKeywords.length} / {MAX_RADARS}</span>
                  </div>
                  {safeKeywords.map((kw) => {
                    const brief = safeBriefs.filter(b => b.keywordId === kw.id).sort((a, b) => (b.generatedAt || 0) - (a.generatedAt || 0))[0] || null;
                    return (
                      <ActiveRadarCard key={kw.id} keyword={kw} brief={brief} generating={generating}
                        updatingIds={updatingIds} onGenerate={handleGenerate} onDelete={onRemove}
                        onOpen={setSelectedBrief} onDeleteBrief={onDeleteBrief} onEdit={handleEdit}
                        existingLabels={existingLabels} />
                    );
                  })}
                </div>
              )}
            </div>

            {/* SLIDE 1 — Create Edition */}
            <div style={{ width: '50%', minWidth: '50%', paddingTop: 4 }}>
              {canAdd ? (
                <>
                  <div className="radar-section-row" style={{ marginBottom: 12 }}>
                    <span className="radar-section-label">NEW EDITION</span>
                  </div>
                  <CreateEditionCard
                    keywords={safeKeywords}
                    pendingQueue={pendingQueue}
                    onSubmit={addToPending}
                    onRemovePending={removePending}
                    onGenerate={handleGenerateFromPending}
                  />
                </>
              ) : (
                <div className="radar-empty">
                  <p className="radar-empty__text">
                    Radar는 최대 {MAX_RADARS}개까지 등록할 수 있습니다.{' '}
                    <button type="button" className="radar-empty__link" onClick={() => goCarousel(0)}>
                      Active Radar 보기
                    </button>
                  </p>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Dot indicators */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, paddingTop: 8 }}>
          {CAROUSEL_TABS.map(({ idx }) => (
            <button key={idx} type="button" onClick={() => goCarousel(idx)} style={{
              width: carouselIdx === idx ? 20 : 8, height: 6, borderRadius: 3, padding: 0, border: 'none', cursor: 'pointer',
              background: carouselIdx === idx ? 'var(--fg)' : 'var(--border)',
              transition: 'all 0.25s',
            }} />
          ))}
        </div>

        {/* Editorial footer */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 6.5, letterSpacing: '0.28em', color: 'rgba(26,21,18,0.2)', textTransform: 'uppercase', lineHeight: 1 }}>
            NEWSRADAR · RADAR FEED
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 48, fontWeight: 800, color: 'rgba(26,21,18,0.06)', lineHeight: 1, userSelect: 'none' }}>
            02
          </span>
        </div>

      </div>
    </div>
  );
}

export default function RadarPageWrapper(props) {
  return (
    <RadarErrorBoundary>
      <RadarPage {...props} />
    </RadarErrorBoundary>
  );
}
