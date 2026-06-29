import { EDITION } from '../utils/edition';

const TABS = [
  { id: 'home',     no: '01', label: 'TODAY' },
  { id: 'radar',    no: '02', label: 'MY RADAR' },
  { id: 'settings', no: '03', label: 'SETTINGS' },
];

export default function TabNav({ tab, onTabChange }) {
  return (
    <header className="topbar">
      {/* Brand wordmark → TODAY */}
      <button
        onClick={() => onTabChange('home')}
        className="topbar__brand"
        aria-label="홈으로 이동"
      >
        <span className="topbar__brand-news">News</span>
        <span className="topbar__brand-radar serif">Radar</span>
      </button>

      {/* Numbered editorial navigation */}
      <nav className="topbar__nav">
        {TABS.map(t => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              className={`topbar__tab${active ? ' is-active' : ''}`}
            >
              <span className="topbar__tab-no serif">{t.no}</span>
              <span className="topbar__tab-label">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Edition stamp (desktop only) */}
      <span className="topbar__vol t-label">{EDITION.volLabel}</span>
    </header>
  );
}
