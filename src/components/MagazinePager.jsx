import { Children, useRef, useState, useEffect, useCallback } from 'react';

/* ─── Bottom Nav Icons ─────────────────────────────────────── */
function IconToday({ active }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth={active ? 1.5 : 1.2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="0" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="3" x2="9" y2="21" opacity="0.4" />
    </svg>
  );
}

function IconRadar({ active }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth={active ? 1.5 : 1.2} strokeLinecap="round">
      <circle cx="12" cy="12" r="9" opacity="0.3" />
      <circle cx="12" cy="12" r="5.5" opacity="0.55" />
      <circle cx="12" cy="12" r="2" />
      <line x1="12" y1="12" x2="21" y2="12" opacity="0.7" />
      <circle cx="17" cy="7.5" r="1" fill="currentColor" stroke="none" opacity="0.85" />
    </svg>
  );
}

function IconSettings({ active }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth={active ? 1.5 : 1.2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12" />
    </svg>
  );
}

/* ─── BottomNav ────────────────────────────────────────────── */
function BottomNav({ index, onChange }) {
  const TABS = [
    { label: 'TODAY',    num: '01', Icon: IconToday },
    { label: 'MY RADAR', num: '02', Icon: IconRadar },
    { label: 'SETTINGS', num: '03', Icon: IconSettings },
  ];

  return (
    <nav className="bottomnav" aria-label="Main navigation">
      <div className="bottomnav__inner">
        {TABS.map(({ label, num, Icon }, i) => (
          <button
            key={i}
            className={`bottomnav__btn${i === index ? ' is-active' : ''}`}
            onClick={() => onChange(i)}
            aria-label={label}
            aria-current={i === index ? 'page' : undefined}
          >
            <span className="bottomnav__icon">
              <Icon active={i === index} />
            </span>
            <span className="bottomnav__label">{label}</span>
            <span className="bottomnav__num">{num}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/* ─── MagazinePager ────────────────────────────────────────── */
export default function MagazinePager({ pages, index, onIndexChange, immersive, children }) {
  const panels = Children.toArray(children);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const start    = useRef(null);
  const axis     = useRef(null);
  const idxRef   = useRef(index);
  const wheelLock = useRef(0);
  idxRef.current = index;

  const go = useCallback((i) => {
    onIndexChange(Math.max(0, Math.min(pages.length - 1, i)));
  }, [pages.length, onIndexChange]);

  useEffect(() => {
    const onKey = (e) => {
      if (immersive) return;
      const el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.key === 'ArrowRight') go(idxRef.current + 1);
      else if (e.key === 'ArrowLeft') go(idxRef.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, immersive]);

  const onTouchStart = (e) => {
    if (immersive || e.touches.length !== 1) return;
    start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    axis.current = null;
  };
  const onTouchMove = (e) => {
    if (!start.current) return;
    const dx = e.touches[0].clientX - start.current.x;
    const dy = e.touches[0].clientY - start.current.y;
    if (axis.current === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10))
      axis.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (axis.current === 'x') {
      let d = dx;
      if ((index === 0 && dx > 0) || (index === pages.length - 1 && dx < 0)) d = dx * 0.3;
      if (!dragging) setDragging(true);
      setDragX(d);
    }
  };
  const onTouchEnd = () => {
    if (axis.current === 'x') {
      const threshold = window.innerWidth * 0.2;
      if (dragX < -threshold) go(index + 1);
      else if (dragX > threshold) go(index - 1);
    }
    setDragging(false); setDragX(0); start.current = null; axis.current = null;
  };

  const onWheel = (e) => {
    if (immersive) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 24) {
      const now = Date.now();
      if (now - wheelLock.current < 700) return;
      wheelLock.current = now;
      go(index + (e.deltaX > 0 ? 1 : -1));
    }
  };

  const trackStyle = {
    width: `${pages.length * 100}vw`,
    transform: `translate3d(calc(${-index * 100}vw + ${dragX}px), 0, 0)`,
    transition: dragging ? 'none' : 'transform 300ms cubic-bezier(0.16,1,0.3,1)',
  };

  return (
    <div className="pager-root">
      {/* ── Page panels ── */}
      <div
        className="pager"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
      >
        <div className="pager__track" style={trackStyle}>
          {panels.map((node, i) => (
            <div
              key={i}
              className={`pager__panel${i === index ? ' is-active' : ''}`}
              aria-hidden={i !== index}
            >
              {node}
            </div>
          ))}
        </div>
      </div>

      {/* ── Bottom navigation ── */}
      <BottomNav index={index} onChange={go} />
    </div>
  );
}
