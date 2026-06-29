import { useState } from 'react';
import { Plus, X, Tag, Link2, Check } from 'lucide-react';

const PRESETS = ['삼성전자', '애플', '테슬라', 'AI', '엔비디아', '카카오', '네이버'];

function TopicBadge({ topic }) {
  const terms = topic.split('&').map(t => t.trim());
  if (terms.length === 1) return <span>{topic}</span>;
  return (
    <span className="flex items-center gap-1">
      {terms.map((t, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span className="text-[#F59E0B] text-[10px] font-bold">AND</span>}
          <span>{t}</span>
        </span>
      ))}
    </span>
  );
}

export default function TopicManager({ topics, onAdd, onRemove }) {
  const [input, setInput] = useState('');
  const [andTerms, setAndTerms] = useState([]); // AND 묶음 대기열

  const addSingle = () => {
    const val = input.trim();
    if (!val) return;
    if (!topics.includes(val)) onAdd(val);
    setInput('');
  };

  const addToAnd = () => {
    const val = input.trim();
    if (!val) return;
    setAndTerms(prev => [...prev, val]);
    setInput('');
  };

  const removeAndTerm = (i) => setAndTerms(prev => prev.filter((_, idx) => idx !== i));

  const commitAnd = () => {
    if (andTerms.length === 0) return;
    const topic = andTerms.join('&');
    if (!topics.includes(topic)) onAdd(topic);
    setAndTerms([]);
    setInput('');
  };

  const cancelAnd = () => { setAndTerms([]); setInput(''); };

  const handleKey = (e) => {
    if (e.key === 'Enter') {
      if (andTerms.length > 0) addToAnd();
      else addSingle();
    }
  };

  const isAndMode = andTerms.length > 0;

  return (
    <div className="bg-[#0F172A] border border-[#334155] rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Tag size={16} className="text-[#22C55E]" />
        <h2 className="text-sm font-semibold text-[#94A3B8] uppercase tracking-wider m-0">관심 주제</h2>
      </div>

      {/* AND 대기열 */}
      {isAndMode && (
        <div className="bg-[#1C1A0F] border border-[#F59E0B]/30 rounded-lg px-3 py-2 mb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[#F59E0B] font-semibold mr-1">AND 검색:</span>
          {andTerms.map((t, i) => (
            <span key={i} className="flex items-center gap-1 bg-[#F59E0B]/20 text-[#FCD34D] text-xs rounded-full px-2 py-0.5">
              {t}
              <button onClick={() => removeAndTerm(i)} className="cursor-pointer hover:text-[#F87171] transition-colors">
                <X size={10} />
              </button>
            </span>
          ))}
          <span className="text-[#F59E0B]/50 text-xs">← 키워드 추가 후 등록</span>
        </div>
      )}

      {/* Input + 추가 버튼 */}
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder={isAndMode ? 'AND 조건 키워드 입력...' : '기업명 또는 키워드 입력...'}
          className={`flex-1 min-w-0 bg-[#1E293B] border rounded-lg px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#475569] outline-none transition-colors ${isAndMode ? 'border-[#F59E0B]/50 focus:border-[#F59E0B]' : 'border-[#334155] focus:border-[#22C55E]'}`}
        />
        {isAndMode ? (
          <button onClick={addToAnd}
            className="shrink-0 flex items-center gap-1 bg-[#F59E0B]/20 hover:bg-[#F59E0B]/30 border border-[#F59E0B]/50 text-[#F59E0B] rounded-lg px-3 py-2 text-xs font-bold cursor-pointer transition-all">
            <Link2 size={13} /> AND+
          </button>
        ) : (
          <button onClick={addSingle}
            className="shrink-0 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg px-3 py-2 cursor-pointer transition-colors">
            <Plus size={16} />
          </button>
        )}
      </div>

      {/* 두 번째 줄 버튼 */}
      {isAndMode ? (
        <div className="flex gap-2 mb-3">
          <button onClick={commitAnd}
            className="flex-1 flex items-center justify-center gap-1.5 bg-[#F59E0B] hover:bg-[#D97706] text-[#0F172A] font-semibold rounded-lg px-3 py-1.5 text-xs cursor-pointer transition-colors">
            <Check size={13} /> AND 검색 등록
          </button>
          <button onClick={cancelAnd}
            className="shrink-0 flex items-center gap-1 text-[#475569] hover:text-[#F87171] border border-[#334155] hover:border-[#F87171] rounded-lg px-3 py-1.5 text-xs cursor-pointer transition-colors">
            <X size={13} /> 취소
          </button>
        </div>
      ) : (
        <button onClick={addToAnd}
          className="w-full flex items-center justify-center gap-1.5 bg-[#1E293B] hover:bg-[#F59E0B]/10 border border-[#334155] hover:border-[#F59E0B]/60 text-[#94A3B8] hover:text-[#F59E0B] rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-all mb-3">
          <Link2 size={13} /> AND 검색 만들기
        </button>
      )}

      {/* Active topics */}
      <div className="flex flex-wrap gap-2 mb-4">
        {topics.map(topic => {
          const isAnd = topic.includes('&');
          return (
            <span
              key={topic}
              className={`flex items-center gap-1.5 border rounded-full px-3 py-1 text-sm text-[#F8FAFC] ${isAnd ? 'bg-[#1C1A0F] border-[#F59E0B]/40' : 'bg-[#1E293B] border-[#334155]'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full pulse-dot ${isAnd ? 'bg-[#F59E0B]' : 'bg-[#22C55E]'}`} />
              <TopicBadge topic={topic} />
              <button
                onClick={() => onRemove(topic)}
                className="text-[#475569] hover:text-[#F87171] cursor-pointer transition-colors ml-0.5"
              >
                <X size={12} />
              </button>
            </span>
          );
        })}
        {topics.length === 0 && (
          <span className="text-sm text-[#475569]">주제를 추가해주세요</span>
        )}
      </div>

      {/* Preset chips */}
      <div>
        <p className="text-xs text-[#475569] mb-2">빠른 추가</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.filter(p => !topics.includes(p)).map(preset => (
            <button
              key={preset}
              onClick={() => onAdd(preset)}
              className="text-xs bg-[#1E293B] hover:bg-[#334155] border border-[#334155] rounded-full px-2.5 py-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer transition-colors"
            >
              + {preset}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
