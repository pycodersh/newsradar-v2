import { useState, useEffect } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';

function getWeekNumber() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7);
}

export default function Header({ theme, setTheme, topics, onAddTopic, onRemoveTopic, onRefresh, loading, topicPanelOpen, onTopicPanelChange }) {
  const [showTopics, setShowTopicsInternal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [input, setInput] = useState('');

  useEffect(() => {
    if (topicPanelOpen !== undefined) setShowTopicsInternal(topicPanelOpen);
  }, [topicPanelOpen]);

  const setShowTopics = (v) => {
    setShowTopicsInternal(v);
    onTopicPanelChange?.(v);
  };

  const week = getWeekNumber();
  const today = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

  const handleAdd = (e) => {
    e.preventDefault();
    const v = input.trim();
    if (v && !topics.includes(v)) {
      if (topics.length >= 3) return; // 무료 한도
      onAddTopic(v);
    }
    setInput('');
  };

  const THEMES = [
    { value: 'light', label: '라이트', Icon: Sun },
    { value: 'dark',  label: '다크',   Icon: Moon },
    { value: 'system',label: '시스템', Icon: Monitor },
  ];

  return (
    <header style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}
      className="sticky top-0 z-50">

      {/* Main header row */}
      <div className="container" style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '0 24px' }}>
        <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>

          {/* Left: wordmark */}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="serif" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--text)' }}>
                NewsRadar
              </span>
              <span className="t-label" style={{ color: 'var(--red)', fontSize: 9 }}>Intelligence</span>
            </div>
          </div>

          {/* Right: edition info + actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <span className="t-label" style={{ color: 'var(--text-3)', fontSize: 9, display: 'none' }}>
              {new Date().getFullYear()} W{String(week).padStart(2,'0')}
            </span>

            <button onClick={() => { setShowTopics(v => !v); setShowSettings(false); }}
              className="t-label cursor-pointer transition-colors"
              style={{ color: showTopics ? 'var(--red)' : 'var(--text-3)', background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'}
              onMouseLeave={e => e.currentTarget.style.color = showTopics ? 'var(--red)' : 'var(--text-3)'}>
              주제 관리
            </button>

            <button onClick={() => { setShowSettings(v => !v); setShowTopics(false); }}
              className="t-label cursor-pointer transition-colors"
              style={{ color: showSettings ? 'var(--red)' : 'var(--text-3)', background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'}
              onMouseLeave={e => e.currentTarget.style.color = showSettings ? 'var(--red)' : 'var(--text-3)'}>
              설정
            </button>
          </div>
        </div>
      </div>

      {/* Topic panel */}
      {showTopics && (
        <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-2)' }}
          className="fade-up">
          <div className="container" style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '20px 24px' }}>
            {topics.length >= 3 ? (
              <div style={{
                padding: '12px 14px', marginBottom: 14,
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 4, fontSize: 13, color: 'var(--text-3)',
                fontFamily: 'var(--font-sans)', lineHeight: 1.6,
              }}>
                토픽 3개를 모두 사용 중입니다.<br />
                <span style={{ color: 'var(--text-4)', fontSize: 12 }}>
                  토픽을 더 추가하려면 Premium이 필요합니다.
                </span>
              </div>
            ) : (
              <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                <input value={input} onChange={e => setInput(e.target.value)}
                  placeholder="키워드를 입력하세요 (예: 네이처셀, 트럼프, 원유)"
                  style={{
                    flex: 1, padding: '9px 14px', fontSize: 14,
                    border: '1px solid var(--border)', borderRadius: 4,
                    background: 'var(--bg-card)', color: 'var(--text)',
                    outline: 'none', fontFamily: 'var(--font-sans)',
                  }} />
                <button type="submit" disabled={!input.trim()}
                  style={{
                    padding: '9px 18px', fontSize: 13, fontWeight: 600,
                    background: input.trim() ? 'var(--red)' : 'var(--border)',
                    color: input.trim() ? 'white' : 'var(--text-3)',
                    border: 'none', borderRadius: 4, cursor: input.trim() ? 'pointer' : 'default',
                    fontFamily: 'var(--font-sans)',
                  }}>
                  등록
                </button>
              </form>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {topics.length === 0 && (
                <span className="t-label" style={{ color: 'var(--text-3)' }}>등록된 주제 없음</span>
              )}
              {topics.map(t => (
                <span key={t} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '5px 12px', fontSize: 13, fontWeight: 500,
                  background: 'var(--bg-card)', border: '1px solid var(--border)',
                  borderRadius: 2, color: 'var(--text-2)',
                }}>
                  {t}
                  <button onClick={() => onRemoveTopic(t)}
                    style={{ color: 'var(--text-3)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: 0 }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Settings panel */}
      {showSettings && (
        <div style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-2)' }}
          className="fade-up">
          <div className="container" style={{ maxWidth: 'var(--max-w)', margin: '0 auto', padding: '20px 24px' }}>
            <p className="t-label" style={{ marginBottom: 12 }}>테마</p>
            <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
              {THEMES.map(({ value, label, Icon }) => (
                <button key={value} onClick={() => setTheme(value)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 14px', fontSize: 13, fontWeight: 500,
                    background: theme === value ? 'var(--text)' : 'var(--bg-card)',
                    color: theme === value ? 'var(--bg)' : 'var(--text-2)',
                    border: `1px solid ${theme === value ? 'var(--text)' : 'var(--border)'}`,
                    borderRadius: 3, cursor: 'pointer', fontFamily: 'var(--font-sans)',
                  }}>
                  <Icon size={12} />{label}
                </button>
              ))}
            </div>

          </div>
        </div>
      )}
    </header>
  );
}
