import { useState, useRef, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import axios from 'axios';

const DEFAULT_QUICK = [
  '처음부터 설명해줘',
  '왜 지금 중요한가?',
  '앞으로 무엇을 봐야 하나?',
  '시장에는 어떤 영향이 있을까?',
  '가장 중요한 변수는?',
];

function getQuickQuestions(topic) {
  const t = (topic || '').toLowerCase();

  if (/네이처셀|fda|바이오|임상|허가|제약|셀트리온|헬스케어/.test(t)) {
    return [
      'FDA 절차상 지금 어느 단계인가?',
      '허가 가능성에 영향을 주는 변수는?',
      '투자자가 봐야 할 다음 일정은?',
      '왜 지금 중요한가?',
      '가장 중요한 변수는?',
    ];
  }

  if (/원유|유가|opec|호르무즈|오펙|배럴/.test(t)) {
    return [
      '유가에 가장 큰 변수는 무엇인가?',
      '호르무즈 해협이 왜 중요한가?',
      '한국 경제에는 어떤 영향이 있을까?',
      '앞으로 무엇을 봐야 하나?',
      '가장 중요한 변수는?',
    ];
  }

  if (/이란|중동|핵협상|사우디|이스라엘/.test(t)) {
    return [
      '지금 왜 긴장이 고조되고 있나?',
      '협상 가능성은 어떻게 보나?',
      '에너지 시장에 어떤 영향이 있을까?',
      '한국에는 어떤 영향이 있나?',
      '앞으로 무엇을 봐야 하나?',
    ];
  }

  if (/트럼프|trump|관세|무역전쟁/.test(t)) {
    return [
      '이번 발언의 실제 정책 영향은?',
      '이전 입장과 무엇이 달라졌나?',
      '시장은 왜 반응했나?',
      '한국에는 어떤 영향이 있나?',
      '앞으로 무엇을 봐야 하나?',
    ];
  }

  if (/반도체|ai칩|엔비디아|nvidia|sk하이닉스|삼성전자|tsmc|hbm/.test(t)) {
    return [
      '반도체 시장에 어떤 영향이 있나?',
      '한국 기업에는 어떤 영향이 있나?',
      '관련 기업은?',
      '가장 중요한 변수는?',
      '앞으로 무엇을 봐야 하나?',
    ];
  }

  if (/ai|인공지능|gpt|claude|llm|openai/.test(t)) {
    return [
      '이 이슈가 AI 산업에 미치는 영향은?',
      '관련 기업은?',
      '규제 가능성은 어떻게 보나?',
      '가장 중요한 변수는?',
      '앞으로 무엇을 봐야 하나?',
    ];
  }

  return DEFAULT_QUICK;
}

const CHAT_COUNT_KEY = 'nr_chat_count_v1';
const DAILY_LIMIT = 5;

function getDailyCount() {
  try {
    const s = localStorage.getItem(CHAT_COUNT_KEY);
    if (!s) return { date: '', count: 0 };
    return JSON.parse(s);
  } catch { return { date: '', count: 0 }; }
}

function incrementDailyCount() {
  const today = new Date().toISOString().slice(0, 10);
  const stored = getDailyCount();
  const count = stored.date === today ? stored.count + 1 : 1;
  localStorage.setItem(CHAT_COUNT_KEY, JSON.stringify({ date: today, count }));
  return count;
}

function getRemainingCount() {
  const today = new Date().toISOString().slice(0, 10);
  const stored = getDailyCount();
  if (stored.date !== today) return DAILY_LIMIT;
  return Math.max(0, DAILY_LIMIT - stored.count);
}

/* Render assistant message with bold markdown-lite support */
function AssistantMessage({ text }) {
  // Split on **bold** markers for minimal formatting
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span style={{ whiteSpace: 'pre-wrap' }}>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        return part;
      })}
    </span>
  );
}

export default function ContextChat({ topic, articles, currentSituation, summary, keyPoints, timeline }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState(getRemainingCount);
  const bottomRef = useRef(null);
  const quickQuestions = getQuickQuestions(topic);

  // Reset conversation when topic changes
  useEffect(() => {
    setMessages([]);
    setInput('');
  }, [topic]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    if (remaining <= 0) return;

    setInput('');
    const userMsg = { role: 'user', content: msg };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    const newCount = incrementDailyCount();
    setRemaining(Math.max(0, DAILY_LIMIT - newCount));

    try {
      const { data } = await axios.post('/api/chat', {
        topic,
        articles: (articles || []).slice(0, 8),
        currentSituation,
        summary,
        keyPoints,
        timeline,
        messages: messages.slice(-12).map(m => ({ role: m.role, content: m.content })),
        userMessage: msg,
      });
      setMessages(prev => [...prev, { role: 'assistant', content: data.response }]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '일시적인 오류가 발생했습니다. Magazine의 기사와 Timeline은 계속 이용하실 수 있습니다.',
      }]);
    } finally {
      setLoading(false);
    }
  };

  const isLimitReached = remaining <= 0;

  return (
    <div>
      {/* Scope notice */}
      <p style={{
        fontSize: 12, color: 'var(--text-4)',
        fontFamily: 'var(--font-sans)', marginBottom: 16, lineHeight: 1.5,
      }}>
        현재 Topic({topic})의 Magazine 정보를 기반으로 답변합니다
      </p>

      {/* Chat area */}
      <div style={{ minHeight: 80, maxHeight: 480, overflowY: 'auto', marginBottom: 16 }}>
        {messages.length === 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {quickQuestions.map(q => (
                <button key={q} onClick={() => !isLimitReached && send(q)}
                  disabled={isLimitReached}
                  style={{
                    padding: '7px 14px', fontSize: 13,
                    border: '1px solid var(--border)',
                    borderRadius: 2, background: 'transparent',
                    color: isLimitReached ? 'var(--text-4)' : 'var(--text-2)',
                    cursor: isLimitReached ? 'default' : 'pointer',
                    fontFamily: 'var(--font-sans)', transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => {
                    if (!isLimitReached) {
                      e.currentTarget.style.borderColor = 'var(--text)';
                      e.currentTarget.style.color = 'var(--text)';
                    }
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.color = isLimitReached ? 'var(--text-4)' : 'var(--text-2)';
                  }}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} style={{
            marginBottom: 12, display: 'flex',
            justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
          }}>
            <div className={m.role === 'user' ? 'chat-user' : 'chat-ai'}>
              {m.role === 'assistant'
                ? <AssistantMessage text={m.content} />
                : <span style={{ whiteSpace: 'pre-wrap' }}>{m.content}</span>
              }
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}>
            <div className="chat-ai" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="spinner" />
              <span style={{ color: 'var(--text-3)', fontSize: 13 }}>분석 중...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Limit reached notice */}
      {isLimitReached && (
        <div style={{
          padding: '12px 14px', marginBottom: 12,
          background: 'var(--bg-card)', border: '1px solid var(--border)',
          borderRadius: 4, fontSize: 13, color: 'var(--text-3)',
          fontFamily: 'var(--font-sans)', lineHeight: 1.6,
        }}>
          오늘의 무료 질문(5회)을 모두 사용했습니다.<br />
          <span style={{ fontSize: 12, color: 'var(--text-4)' }}>
            내일 다시 이용 가능합니다. Premium에서는 무제한으로 질문할 수 있습니다.
          </span>
        </div>
      )}

      {/* Daily counter */}
      {!isLimitReached && messages.length > 0 && (
        <p style={{
          fontSize: 11, color: 'var(--text-4)',
          fontFamily: 'var(--font-sans)', marginBottom: 8,
        }}>
          오늘 남은 질문: {remaining}회
        </p>
      )}

      {/* Input */}
      <form onSubmit={e => { e.preventDefault(); send(); }}
        style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={isLimitReached ? '오늘의 질문을 모두 사용했습니다' : `${topic}에 대해 질문하세요...`}
          rows={1}
          disabled={loading || isLimitReached}
          style={{
            flex: 1, padding: '10px 14px', fontSize: 14,
            border: '1px solid var(--border)', borderRadius: 3,
            background: 'var(--bg-card)', color: 'var(--text)',
            resize: 'none', outline: 'none',
            fontFamily: 'var(--font-sans)', lineHeight: 1.5,
            transition: 'border-color 0.15s',
            opacity: isLimitReached ? 0.5 : 1,
          }}
          onFocus={e => !isLimitReached && (e.target.style.borderColor = 'var(--text)')}
          onBlur={e => e.target.style.borderColor = 'var(--border)'}
        />
        <button type="submit" disabled={!input.trim() || loading || isLimitReached}
          style={{
            width: 38, height: 38, borderRadius: 3,
            background: input.trim() && !loading && !isLimitReached ? 'var(--text)' : 'var(--border)',
            border: 'none',
            cursor: input.trim() && !loading && !isLimitReached ? 'pointer' : 'default',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: input.trim() && !loading && !isLimitReached ? 'var(--bg)' : 'var(--text-3)',
            flexShrink: 0, transition: 'background 0.15s',
          }}>
          <ArrowUp size={16} />
        </button>
      </form>
    </div>
  );
}
