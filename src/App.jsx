import { useState, useEffect, useRef, useCallback } from 'react';
import MagazinePager from './components/MagazinePager';
import HomePage from './pages/HomePage';
import RadarPage from './pages/RadarPage';
import SettingsPage from './pages/SettingsPage';
import { useTheme } from './hooks/useTheme';
import { useKeywords } from './hooks/useKeywords';
import { useBriefs } from './hooks/useBriefs';

const PAGES = [
  { id: 'home',     no: '01', label: "Today's Edition" },
  { id: 'radar',    no: '02', label: 'My Radar' },
  { id: 'settings', no: '03', label: 'Settings' },
];

export default function App() {
  const { theme, setTheme } = useTheme();
  const { keywords, addKeyword, removeKeyword, updateKeyword } = useKeywords();
  const { briefs, generateBrief, generating, deleteBrief, updatingIds, clearNewUpdate } = useBriefs();

  const [index, setIndex] = useState(0);
  const [imm, setImm] = useState([false, false, false]);
  const setImmFor = (i) => (v) =>
    setImm(prev => (prev[i] === v ? prev : Object.assign([...prev], { [i]: v })));
  const immersive = imm[index];

  // ── 앱 내부 히스토리 관리 ──────────────────────────────────────────────
  // 각 페이지가 뒤로가기 핸들러를 등록하는 ref
  const pageBackHandlers = useRef([null, null, null]);

  // 최신 상태를 refs로 유지 (popstate 핸들러 stale closure 방지)
  const indexRef = useRef(index);
  const immRef   = useRef(imm);
  useEffect(() => { indexRef.current = index; }, [index]);
  useEffect(() => { immRef.current   = imm;   }, [imm]);

  // 각 페이지가 뒤로가기 핸들러를 등록/해제하는 콜백
  const registerHomeBack     = useCallback((fn) => { pageBackHandlers.current[0] = fn; }, []);
  const registerRadarBack    = useCallback((fn) => { pageBackHandlers.current[1] = fn; }, []);
  const registerSettingsBack = useCallback((fn) => { pageBackHandlers.current[2] = fn; }, []);

  // 앱 레벨 뒤로가기 로직 (ref를 통해 항상 최신 상태 접근)
  const handleAppBackRef = useRef(null);
  handleAppBackRef.current = () => {
    const idx = indexRef.current;
    const isImm = immRef.current[idx];

    if (isImm) {
      // 현재 페이지의 서브뷰 닫기
      pageBackHandlers.current[idx]?.();
    } else if (idx !== 0) {
      // 홈으로 이동
      setIndex(0);
      setImm([false, false, false]);
    }
    // 홈 + 서브뷰 없음 → 아무 동작도 하지 않음 (앱 종료 방지)
  };

  useEffect(() => {
    // floor 엔트리(뒤로가기의 하한선) + current 엔트리 초기화
    history.replaceState({ appFloor: true }, '');
    history.pushState({ appNav: true }, '');

    const onPopState = () => {
      // 항상 current 엔트리를 다시 push해서 앱 밖으로 나가지 않도록 유지
      history.pushState({ appNav: true }, '');
      handleAppBackRef.current?.();
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []); // 마운트 시 1회만
  // ─────────────────────────────────────────────────────────────────────

  return (
    <MagazinePager pages={PAGES} index={index} onIndexChange={setIndex} immersive={immersive}>
      <HomePage onImmersive={setImmFor(0)} onNavigate={setIndex} onRegisterBack={registerHomeBack} />
      <RadarPage
        keywords={keywords}
        briefs={briefs}
        onAdd={addKeyword}
        onRemove={removeKeyword}
        onUpdateKeyword={updateKeyword}
        onGenerate={generateBrief}
        generating={generating}
        onDeleteBrief={deleteBrief}
        updatingIds={updatingIds}
        onClearNewUpdate={clearNewUpdate}
        onImmersive={setImmFor(1)}
        onRegisterBack={registerRadarBack}
      />
      <SettingsPage theme={theme} setTheme={setTheme} onImmersive={setImmFor(2)} onRegisterBack={registerSettingsBack} />
    </MagazinePager>
  );
}
