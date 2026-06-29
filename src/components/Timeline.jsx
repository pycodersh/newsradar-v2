const STAGE_META = {
  ORIGIN:     { label: '발단',       isAI: true  },
  ESCALATION: { label: '전개',       isAI: true  },
  TRIGGER:    { label: '직접 원인',  isAI: false },
  REACTION:   { label: '반응',       isAI: false },
  IMPACT:     { label: '현재 영향',  isAI: false },
  WATCH:      { label: '주목할 변수', isAI: true  },
};

/* ── Causal connector between stages ── */
function CausalConnector({ label }) {
  if (!label) return null;
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '4px 0 4px 16px',
    }}>
      <div style={{
        width: 1, height: 24, background: 'var(--border)',
        flexShrink: 0,
      }} />
      <span style={{
        fontSize: 11, color: 'var(--text-4)',
        fontFamily: 'var(--font-sans)', fontStyle: 'italic',
      }}>
        {label}
      </span>
    </div>
  );
}

/* ── Single stage card ── */
function StageCard({ event }) {
  const meta = STAGE_META[event.stage] || { label: event.stage, isAI: true };
  const isArticle = event.source_type === 'article';
  const isImpact  = event.stage === 'IMPACT';
  const isWatch   = event.stage === 'WATCH';

  return (
    <div style={{
      borderLeft: `2px solid ${isImpact ? 'var(--red)' : 'var(--border)'}`,
      paddingLeft: 16,
      paddingTop: 14,
      paddingBottom: 14,
      borderStyle: isWatch ? 'dashed' : 'solid',
    }}>
      {/* Stage label row */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', marginBottom: 6,
        flexWrap: 'wrap', gap: 6,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            fontSize: 9, fontWeight: 900, letterSpacing: '0.14em',
            textTransform: 'uppercase', color: 'var(--text-3)',
            fontFamily: 'var(--font-sans)',
          }}>
            {event.stage}
          </span>
          <span style={{
            fontSize: 11, color: 'var(--text-4)',
            fontFamily: 'var(--font-sans)',
          }}>
            {meta.label}
          </span>
          {isImpact && (
            <span style={{
              fontSize: 9, fontWeight: 700, letterSpacing: '0.1em',
              color: 'var(--red)', fontFamily: 'var(--font-sans)',
            }}>
              ● 현재
            </span>
          )}
        </div>

        {/* Source badge */}
        <span style={{
          fontSize: 10, color: isArticle ? 'var(--text-3)' : 'var(--text-4)',
          fontFamily: 'var(--font-sans)',
        }}>
          {isArticle ? '📰 기사 기반' : '🧠 AI 배경지식'}
        </span>
      </div>

      {/* Title */}
      {event.title && (
        <p style={{
          fontSize: 13, fontWeight: 700,
          color: isImpact ? 'var(--text)' : 'var(--text-2)',
          fontFamily: 'var(--font-sans)', marginBottom: 6,
          lineHeight: 1.4,
        }}>
          {event.title}
        </p>
      )}

      {/* Description */}
      <p style={{
        fontSize: 14, lineHeight: 1.75,
        color: isImpact ? 'var(--text)' : 'var(--text-2)',
        fontFamily: 'var(--font-sans)',
      }}>
        {event.description}
      </p>

      {/* Source label */}
      {event.source_label && (
        <p style={{
          marginTop: 8, fontSize: 10,
          color: 'var(--text-4)', fontFamily: 'var(--font-sans)',
          fontStyle: 'italic',
        }}>
          {event.source_label}
        </p>
      )}

      {/* WATCH disclaimer */}
      {isWatch && (
        <p style={{
          marginTop: 6, fontSize: 10, color: 'var(--text-4)',
          fontFamily: 'var(--font-sans)', fontStyle: 'italic',
        }}>
          * AI 전망 · 확정된 사실이 아닙니다
        </p>
      )}
    </div>
  );
}

/* ── Section separator ── */
function SectionDivider({ label }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      margin: '8px 0',
    }}>
      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      <span style={{
        fontSize: 10, color: 'var(--text-4)',
        fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap',
        letterSpacing: '0.06em',
      }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
    </div>
  );
}

/* ── Main Timeline component ── */
export default function Timeline({ events = [] }) {
  if (!events.length) return null;

  const aiStages = ['ORIGIN', 'ESCALATION'];
  const articleStages = ['TRIGGER', 'REACTION', 'IMPACT'];

  const aiEvents      = events.filter(e => aiStages.includes(e.stage));
  const articleEvents = events.filter(e => articleStages.includes(e.stage));
  const watchEvent    = events.find(e => e.stage === 'WATCH');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>

      {/* AI background knowledge section */}
      {aiEvents.length > 0 && (
        <>
          <p style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
            color: 'var(--text-4)', fontFamily: 'var(--font-sans)',
            textTransform: 'uppercase', marginBottom: 10,
          }}>
            🧠 AI 배경지식 기반
          </p>
          {aiEvents.map((ev, i) => (
            <div key={ev.stage}>
              <StageCard event={ev} />
              {ev.causal_label_after && (
                (i < aiEvents.length - 1 || articleEvents.length > 0) && (
                  <CausalConnector label={ev.causal_label_after} />
                )
              )}
            </div>
          ))}
        </>
      )}

      {/* Divider between AI and article sections */}
      {aiEvents.length > 0 && articleEvents.length > 0 && (
        <SectionDivider label="📰 기사 기반" />
      )}

      {/* Article-based section */}
      {articleEvents.length > 0 && (
        <>
          {aiEvents.length === 0 && (
            <p style={{
              fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
              color: 'var(--text-4)', fontFamily: 'var(--font-sans)',
              textTransform: 'uppercase', marginBottom: 10,
            }}>
              📰 기사 기반
            </p>
          )}
          {articleEvents.map((ev, i) => (
            <div key={ev.stage}>
              <StageCard event={ev} />
              {ev.causal_label_after && i < articleEvents.length - 1 && (
                <CausalConnector label={ev.causal_label_after} />
              )}
            </div>
          ))}
        </>
      )}

      {/* WATCH — always last, with divider */}
      {watchEvent && (
        <>
          <SectionDivider label="앞으로" />
          <StageCard event={watchEvent} />
        </>
      )}
    </div>
  );
}
