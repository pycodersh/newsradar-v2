import { useState } from 'react';

function timeAgo(d) {
  if (!d) return null;
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return '방금 전';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

const DATE_RANGES = [
  { value: 7,   label: '최근 7일'   },
  { value: 30,  label: '최근 30일'  },
  { value: 90,  label: '최근 3개월' },
  { value: 180, label: '최근 6개월' },
  { value: 365, label: '최근 1년'   },
  { value: 0,   label: '전체'       },
];

export default function KeywordsPage({ keywords, onAdd, onRemove }) {
  const [kws, setKws] = useState(['']);
  const [dateRange, setDateRange] = useState(30);
  const [error, setError] = useState('');

  const addInput = () => {
    if (kws.length >= 5) return;
    setKws(prev => [...prev, '']);
  };

  const updateInput = (i, val) => {
    setKws(prev => prev.map((k, idx) => idx === i ? val : k));
  };

  const removeInput = (i) => {
    if (kws.length === 1) return;
    setKws(prev => prev.filter((_, idx) => idx !== i));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const valid = kws.map(k => k.trim()).filter(Boolean);
    if (!valid.length) { setError('키워드를 입력하세요'); return; }
    if (keywords.length >= 20) { setError('최대 20개까지 등록 가능합니다'); return; }
    const label = valid.join(' + ');
    if (keywords.some(k => k.label === label)) { setError('이미 등록된 키워드 조합입니다'); return; }
    onAdd({ keywords: valid, dateRange });
    setKws(['']);
    setDateRange(30);
    setError('');
  };

  return (
    <div style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '0 24px' }}>
      <div style={{ paddingTop: 28, paddingBottom: 48 }} className="fade-up">
        <hr className="rule-thick" style={{ marginBottom: 20 }} />

        {/* Add form */}
        <div style={{ marginBottom: 36 }}>
          <p className="t-label" style={{ marginBottom: 6 }}>키워드 등록</p>
          <p style={{
            fontSize: 12, color: 'var(--text-4)',
            fontFamily: 'var(--font-sans)', marginBottom: 20,
          }}>
            AND 조합 최대 5개 · OR/NOT 미지원 · 최대 20개 저장
          </p>

          <form onSubmit={handleSubmit}>
            {/* Keyword inputs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              {kws.map((kw, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {i > 0 && (
                    <span style={{
                      fontSize: 9, fontWeight: 900, color: 'var(--text-4)',
                      fontFamily: 'var(--font-sans)', flexShrink: 0,
                      letterSpacing: '0.08em',
                    }}>AND</span>
                  )}
                  <input
                    value={kw}
                    onChange={e => updateInput(i, e.target.value)}
                    placeholder={i === 0 ? '예: Iran, Trump, 원유, OpenAI' : `키워드 ${i + 1}`}
                    style={{
                      flex: 1, padding: '9px 13px', fontSize: 14,
                      border: '1px solid var(--border)', borderRadius: 3,
                      background: 'var(--bg-card)', color: 'var(--text)',
                      outline: 'none', fontFamily: 'var(--font-sans)',
                      transition: 'border-color 0.15s',
                    }}
                    onFocus={e => e.target.style.borderColor = 'var(--text)'}
                    onBlur={e => e.target.style.borderColor = 'var(--border)'}
                  />
                  {kws.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeInput(i)}
                      style={{
                        fontSize: 15, color: 'var(--text-4)',
                        background: 'none', border: 'none', cursor: 'pointer',
                        padding: '0 4px', flexShrink: 0,
                      }}
                      onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text-4)'}
                    >×</button>
                  )}
                </div>
              ))}
            </div>

            {kws.length < 5 && (
              <button
                type="button"
                onClick={addInput}
                style={{
                  fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                  color: 'var(--text-3)',
                  background: 'none', border: '1px dashed var(--border)',
                  cursor: 'pointer', fontFamily: 'var(--font-sans)',
                  padding: '7px 14px', borderRadius: 3,
                  marginBottom: 20, display: 'block',
                  transition: 'border-color 0.15s, color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--text-3)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}
              >
                + AND 키워드 추가
              </button>
            )}

            {/* Date range */}
            <div style={{ marginBottom: 20 }}>
              <p style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                color: 'var(--text-4)', fontFamily: 'var(--font-sans)', marginBottom: 10,
              }}>검색 기간</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {DATE_RANGES.map(({ value, label }) => {
                  const active = dateRange === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDateRange(value)}
                      style={{
                        padding: '5px 12px', fontSize: 11, fontFamily: 'var(--font-sans)',
                        border: `1px solid ${active ? 'var(--text)' : 'var(--border)'}`,
                        borderRadius: 3, cursor: 'pointer',
                        background: active ? 'var(--text)' : 'var(--bg-card)',
                        color: active ? 'var(--bg)' : 'var(--text-3)',
                        fontWeight: active ? 700 : 400,
                        transition: 'all 0.15s',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p style={{ fontSize: 12, color: 'var(--red)', marginBottom: 10, fontFamily: 'var(--font-sans)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              style={{
                padding: '10px 28px', fontSize: 13, fontWeight: 700,
                background: 'var(--red)', color: 'white',
                border: 'none', borderRadius: 3, cursor: 'pointer',
                fontFamily: 'var(--font-sans)', letterSpacing: '0.02em',
              }}
            >
              등록
            </button>
          </form>
        </div>

        <hr className="rule" style={{ marginBottom: 24 }} />

        {/* Keywords list */}
        <div>
          <div style={{
            display: 'flex', alignItems: 'baseline',
            justifyContent: 'space-between', marginBottom: 16,
          }}>
            <p className="t-label">등록된 키워드</p>
            <span style={{ fontSize: 10, color: 'var(--text-4)', fontFamily: 'var(--font-sans)' }}>
              {keywords.length} / 20
            </span>
          </div>

          {keywords.length === 0 ? (
            <p style={{
              fontSize: 14, color: 'var(--text-4)',
              fontFamily: 'var(--font-sans)', fontStyle: 'italic',
              padding: '28px 0',
            }}>
              등록된 키워드가 없습니다.<br />
              위에서 관심 키워드를 추가해보세요.
            </p>
          ) : (
            keywords.map(kw => (
              <div
                key={kw.id}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '14px 0', borderBottom: '1px solid var(--border-2)',
                }}
              >
                <div>
                  <p style={{
                    fontSize: 15, fontFamily: 'var(--font-sans)',
                    color: 'var(--text)', fontWeight: 600, marginBottom: 4,
                  }}>
                    {kw.label}
                  </p>
                  <p style={{ fontSize: 11, color: 'var(--text-4)', fontFamily: 'var(--font-sans)' }}>
                    {DATE_RANGES.find(d => d.value === kw.dateRange)?.label || '최근 30일'}
                    {' · '}
                    {timeAgo(kw.addedAt)} 등록
                  </p>
                </div>
                <button
                  onClick={() => onRemove(kw.id)}
                  style={{
                    fontSize: 15, color: 'var(--text-4)',
                    background: 'none', border: 'none',
                    cursor: 'pointer', padding: '4px 8px', flexShrink: 0,
                    transition: 'color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-4)'}
                  title="삭제"
                >×</button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
