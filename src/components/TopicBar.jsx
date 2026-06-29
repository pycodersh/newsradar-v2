import { useState, useRef, useEffect } from 'react';
import { Plus, X, Link2, Check, Search } from 'lucide-react';

const PRESETS = ['삼성전자', '애플', '테슬라', 'AI', '엔비디아', '카카오', '네이버'];

const TopicLabel = ({ topic }) => {
  const terms = topic.split('&').map(t => t.trim());
  if (terms.length === 1) return <span>{topic}</span>;
  return (
    <span className="flex items-center gap-1">
      {terms.map((t, i) => (
        <span key={i} className="flex items-center gap-0.5">
          {i > 0 && <span className="text-[#fbbf24] text-[9px] font-black tracking-widest">AND</span>}
          <span>{t}</span>
        </span>
      ))}
    </span>
  );
};

export default function TopicBar({ topics, onAdd, onRemove, activeFilter, onFilterChange }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [andTerms, setAndTerms] = useState([]);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const isAndMode = andTerms.length > 0;

  // 외부 클릭 시 닫기
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (!panelRef.current?.contains(e.target)) { setOpen(false); setAndTerms([]); setInput(''); }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const addSingle = () => {
    const v = input.trim();
    if (v && !topics.includes(v)) onAdd(v);
    setInput(''); setOpen(false);
  };
  const addToAnd = () => {
    const v = input.trim();
    if (v) { setAndTerms(p => [...p, v]); setInput(''); inputRef.current?.focus(); }
  };
  const commitAnd = () => {
    if (!andTerms.length) return;
    const topic = andTerms.join('&');
    if (!topics.includes(topic)) onAdd(topic);
    setAndTerms([]); setInput(''); setOpen(false);
  };
  const handleKey = (e) => {
    if (e.key === 'Enter') isAndMode ? addToAnd() : addSingle();
    if (e.key === 'Escape') { setOpen(false); setAndTerms([]); setInput(''); }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Chips row */}
      <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {/* 전체 */}
        <button onClick={() => onFilterChange('전체')} className={`shrink-0 h-8 px-4 rounded-full text-sm font-medium cursor-pointer transition-all duration-200 ${activeFilter === '전체' ? 'bg-white text-black font-semibold' : 'text-[#64748b] hover:text-white'}`} style={activeFilter !== '전체' ? { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' } : {}}>
          전체
        </button>

        {topics.map(topic => {
          const isAnd = topic.includes('&');
          const isActive = activeFilter === topic;
          return (
            <div key={topic} className={`shrink-0 flex items-center h-8 rounded-full text-sm font-medium transition-all duration-200 ${isActive ? (isAnd ? 'text-black font-semibold' : 'bg-white text-black font-semibold') : 'text-[#64748b] hover:text-white'}`}
              style={isActive && isAnd ? { background: 'linear-gradient(135deg,#f59e0b,#fbbf24)', boxShadow: '0 0 16px rgba(245,158,11,0.3)' }
                : !isActive ? { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' } : {}}>
              <button onClick={() => onFilterChange(topic)} className="flex items-center gap-1.5 pl-3 pr-1 h-full cursor-pointer">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 pulse-dot ${isActive ? 'bg-black/50' : isAnd ? 'bg-[#f59e0b]' : 'bg-[#22c55e]'}`} />
                <TopicLabel topic={topic} />
              </button>
              <button onClick={() => onRemove(topic)} className="pr-2.5 pl-0.5 h-full flex items-center cursor-pointer opacity-40 hover:opacity-100 transition-opacity" aria-label={`${topic} 삭제`}>
                <X size={11} />
              </button>
            </div>
          );
        })}

        {/* + 버튼 */}
        <button onClick={() => { setOpen(v => !v); setTimeout(() => inputRef.current?.focus(), 60); }}
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[#64748b] hover:text-white cursor-pointer transition-all duration-200"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
          aria-label="주제 추가">
          <Plus size={15} />
        </button>
      </div>

      {/* ── Dropdown panel (solid, no overlap) ── */}
      {open && (
        <div className="absolute top-11 left-0 z-[100] w-80 rounded-2xl p-4 shadow-2xl animate-fade-up"
          style={{ background: 'rgba(8,9,18,0.97)', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 24px 64px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.06)' }}>

          {/* AND 대기열 */}
          {isAndMode && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl p-2.5 mb-3" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>
              <span className="text-[10px] font-black text-[#fbbf24] uppercase tracking-widest">AND</span>
              {andTerms.map((t, i) => (
                <span key={i} className="flex items-center gap-1 text-[#fcd34d] text-xs rounded-full px-2 py-0.5" style={{ background: 'rgba(245,158,11,0.2)' }}>
                  {t}
                  <button onClick={() => setAndTerms(p => p.filter((_, j) => j !== i))} className="cursor-pointer hover:text-red-400 transition-colors"><X size={9} /></button>
                </span>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="flex gap-2 mb-2">
            <div className="flex-1 flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <Search size={13} className="text-[#475569] shrink-0" />
              <input ref={inputRef} type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey}
                placeholder={isAndMode ? 'AND 조건 추가...' : '키워드 입력...'}
                className="flex-1 bg-transparent text-sm text-white placeholder-[#3f4a5a] outline-none" />
            </div>
            {isAndMode ? (
              <button onClick={addToAnd} className="shrink-0 rounded-xl px-3 text-xs font-bold cursor-pointer transition-all text-[#fbbf24]" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)' }}>
                AND+
              </button>
            ) : (
              <button onClick={addSingle} className="shrink-0 rounded-xl px-3 text-sm font-semibold cursor-pointer transition-all text-black" style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)' }}>
                <Plus size={15} />
              </button>
            )}
          </div>

          {/* 2번째 줄 버튼 */}
          <div className="flex gap-2 mb-4">
            {isAndMode ? (
              <>
                <button onClick={commitAnd} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold cursor-pointer transition-all text-black" style={{ background: 'linear-gradient(135deg,#f59e0b,#fbbf24)' }}>
                  <Check size={12} /> AND 검색 등록
                </button>
                <button onClick={() => { setAndTerms([]); setInput(''); }} className="rounded-xl px-3 text-xs text-[#64748b] hover:text-white cursor-pointer transition-colors" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  취소
                </button>
              </>
            ) : (
              <button onClick={addToAnd} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium cursor-pointer transition-all text-[#94a3b8] hover:text-[#fbbf24]" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(245,158,11,0.15)' }}>
                <Link2 size={12} /> AND 검색 만들기
              </button>
            )}
          </div>

          {/* 프리셋 */}
          <p className="text-[10px] font-semibold text-[#334155] uppercase tracking-wider mb-2">빠른 추가</p>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.filter(p => !topics.includes(p)).map(p => (
              <button key={p} onClick={() => { onAdd(p); setOpen(false); }}
                className="text-xs rounded-full px-2.5 py-1 text-[#64748b] hover:text-white cursor-pointer transition-all"
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
                + {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
