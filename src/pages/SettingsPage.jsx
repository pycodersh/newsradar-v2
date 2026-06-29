import { useState, useEffect } from 'react';
import { Info, Bell, Globe, ChevronRight, ChevronLeft } from 'lucide-react';

const SETTINGS_HERO = 'https://images.pexels.com/photos/2249063/pexels-photo-2249063.jpeg?auto=compress&cs=tinysrgb&w=1400';

function fmtDate() {
  return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

/* ── Shared sub-page wrapper ─────────────────────────────── */
function DetailPage({ title, onBack, children }) {
  return (
    <div className="settings-panel light-page fade-up">
      <button className="settings-panel__back" onClick={onBack}>
        <ChevronLeft size={13} />
        SETTINGS
      </button>
      <div className="settings-panel__body">
        <h2 className="settings-panel__title">{title}</h2>
        <hr className="settings-rule" />
        {children}
      </div>
    </div>
  );
}

/* ── Setting Row ─────────────────────────────────────────── */
function SettingRow({ label, desc, children }) {
  return (
    <div className="settings-setting-row">
      <div style={{ flex: 1 }}>
        <p className="settings-setting-label">{label}</p>
        {desc && <p className="settings-setting-desc">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

/* ── Toggle ──────────────────────────────────────────────── */
function Toggle({ value, onChange }) {
  return (
    <button type="button" className={`toggle${value ? ' is-on' : ''}`} onClick={() => onChange(!value)}>
      <span className="toggle__thumb" />
    </button>
  );
}

/* ── Segmented Control ───────────────────────────────────── */
function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="seg-ctrl">
      {options.map(opt => (
        <button key={opt.value} type="button"
          className={`seg-ctrl__btn${value === opt.value ? ' is-active' : ''}`}
          onClick={() => onChange(opt.value)}>
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/* ── Section Label ───────────────────────────────────────── */
function SectionLabel({ children }) {
  return <p className="settings-section-label">{children}</p>;
}

/* ── PREFERENCES ─────────────────────────────────────────── */
function PreferencesPanel({ onBack, theme, setTheme }) {
  const load = (key, def) => { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } };
  const [language, setLanguage] = useState(() => load('nr_pref_lang', 'ko'));
  const [textSize, setTextSize] = useState(() => load('nr_pref_textsize', 'default'));
  const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  return (
    <DetailPage title="Preferences" onBack={onBack}>
      <SectionLabel>Language</SectionLabel>
      <SettingRow label="표시 언어" desc="UI 및 AI 요약 생성 언어">
        <SegmentedControl
          options={[{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]}
          value={language}
          onChange={v => { setLanguage(v); save('nr_pref_lang', v); }}
        />
      </SettingRow>

      <SectionLabel>Appearance</SectionLabel>
      <SettingRow label="화면 테마" desc="앱의 색상 모드를 선택합니다">
        <SegmentedControl
          options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]}
          value={theme}
          onChange={setTheme}
        />
      </SettingRow>

      <SectionLabel>Text Size</SectionLabel>
      <SettingRow label="본문 텍스트 크기" desc="기사 본문의 텍스트 크기를 조정합니다">
        <SegmentedControl
          options={[{ value: 'small', label: 'S' }, { value: 'default', label: 'M' }, { value: 'large', label: 'L' }]}
          value={textSize}
          onChange={v => { setTextSize(v); save('nr_pref_textsize', v); }}
        />
      </SettingRow>
    </DetailPage>
  );
}

/* ── NOTIFICATIONS ───────────────────────────────────────── */
function NotificationsPanel({ onBack }) {
  const load = (key, def) => { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } };
  const [pushEnabled, setPushEnabled] = useState(() => load('nr_notif_push', false));
  const [dailyBrief,  setDailyBrief]  = useState(() => load('nr_notif_top', true));
  const [radarUpdate, setRadarUpdate] = useState(() => load('nr_notif_radar', true));
  const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  const handlePush = (v) => {
    if (v && 'Notification' in window) {
      Notification.requestPermission().then(p => {
        const granted = p === 'granted';
        setPushEnabled(granted); save('nr_notif_push', granted);
      });
    } else {
      setPushEnabled(v); save('nr_notif_push', v);
    }
  };

  return (
    <DetailPage title="Notifications" onBack={onBack}>
      <SectionLabel>Push Notifications</SectionLabel>
      <SettingRow label="푸시 알림" desc="기기 알림을 허용합니다">
        <Toggle value={pushEnabled} onChange={handlePush} />
      </SettingRow>

      <SectionLabel>Daily Brief</SectionLabel>
      <SettingRow label="오늘의 Top Stories" desc="매일 아침 AI가 선정한 주요 뉴스를 알립니다">
        <Toggle value={dailyBrief} onChange={v => { setDailyBrief(v); save('nr_notif_top', v); }} />
      </SettingRow>

      <SectionLabel>My Radar</SectionLabel>
      <SettingRow label="Radar 업데이트 알림" desc="등록한 Radar에 중요한 업데이트 발생 시 알립니다">
        <Toggle value={radarUpdate} onChange={v => { setRadarUpdate(v); save('nr_notif_radar', v); }} />
      </SettingRow>

      {!pushEnabled && (
        <div className="error-box" style={{ marginTop: 20 }}>
          푸시 알림을 활성화하면 중요한 뉴스를 놓치지 않을 수 있습니다.
        </div>
      )}
    </DetailPage>
  );
}

/* ── ABOUT ───────────────────────────────────────────────── */
const PRIVACY_POLICY = `제1조 (개인정보 수집 및 이용 목적)

NewsRadar(이하 "서비스")는 사용자의 개인정보를 수집하지 않습니다. 서비스는 사용자의 키워드, 브리프, 환경설정 등 모든 데이터를 사용자 기기의 로컬 스토리지에만 저장합니다.

제2조 (수집하는 정보)

서비스는 다음과 같은 기술적 정보를 일시적으로 처리합니다.

• 사용자가 입력한 키워드 및 검색어 (기기 내 저장)
• 생성된 브리프 데이터 (기기 내 저장)
• 앱 환경설정 (기기 내 저장)

위 데이터는 서버에 전송되거나 저장되지 않으며, 사용자가 앱 데이터를 삭제하면 즉시 소멸됩니다.

제3조 (제3자 서비스)

서비스는 다음 제3자 API를 활용합니다.

• Anthropic Claude API: AI 뉴스 요약 생성에 사용됩니다.
• Google News RSS: 뉴스 기사 수집에 사용됩니다.
• Pexels API: 이미지 제공에 사용됩니다.

제4조 (쿠키 및 추적)

서비스는 사용자를 추적하는 쿠키를 사용하지 않습니다.

제5조 (문의)

개인정보 관련 문의: shkim7025@gmail.com`;

const TERMS_OF_SERVICE = `제1조 (목적)

본 약관은 NewsRadar(이하 "서비스")의 이용 조건 및 절차에 관한 사항을 규정합니다.

제2조 (서비스 내용)

서비스는 다음 기능을 제공합니다.

• Google News RSS 기반 실시간 뉴스 수집
• Anthropic Claude AI를 활용한 뉴스 요약 및 브리프 생성
• 사용자 정의 키워드 기반 뉴스 모니터링 (My Radar)
• 편집장 AI 큐레이션 (Top Stories, Editor's Note)

제3조 (이용 조건)

• 서비스는 개인 비상업적 용도로만 사용할 수 있습니다.
• AI가 생성한 콘텐츠는 참고용이며, 중요한 의사결정에 단독 활용을 권장하지 않습니다.

제4조 (AI 생성 콘텐츠 면책)

서비스 내 AI 요약, 브리프 등은 AI가 자동 생성한 내용입니다. 사실의 완전한 정확성을 보장하지 않습니다.

제5조 (준거법)

본 약관은 대한민국 법률에 따라 해석 및 적용됩니다.`;

function DocPage({ title, content, onBack }) {
  return (
    <DetailPage title={title} onBack={onBack}>
      {content.split('\n\n').map((block, i) => {
        const lines = block.split('\n');
        return (
          <div key={i} style={{ marginBottom: 18 }}>
            {lines.map((line, j) => {
              const isSubHead = /^제\d+조/.test(line);
              const isBullet  = /^[•·\-]/.test(line);
              return (
                <p key={j} style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: isSubHead ? 700 : 400, color: isSubHead ? 'var(--fg)' : isBullet ? 'var(--muted)' : 'var(--muted)', lineHeight: 1.8, paddingLeft: isBullet ? 8 : 0, marginBottom: isSubHead ? 4 : 2 }}>
                  {line}
                </p>
              );
            })}
          </div>
        );
      })}
      <p style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginTop: 28, letterSpacing: '0.1em' }}>
        최종 업데이트: 2025년 1월 1일
      </p>
    </DetailPage>
  );
}

function AboutPanel({ onBack }) {
  const [subPage, setSubPage] = useState(null);

  if (subPage === 'privacy') return <DocPage title="개인정보처리방침" content={PRIVACY_POLICY} onBack={() => setSubPage(null)} />;
  if (subPage === 'terms')   return <DocPage title="이용약관" content={TERMS_OF_SERVICE} onBack={() => setSubPage(null)} />;

  const LINK_ITEMS = [
    { label: 'Privacy Policy', desc: '수집 정보 및 처리 방법', key: 'privacy' },
    { label: 'Terms of Service', desc: '서비스 이용 조건', key: 'terms' },
    { label: 'Contact', desc: 'shkim7025@gmail.com', key: 'contact' },
    { label: 'Feedback', desc: '서비스 개선 의견을 보내주세요', key: 'feedback' },
  ];

  const handleLink = (key) => {
    if (key === 'privacy' || key === 'terms') { setSubPage(key); return; }
    if (key === 'contact' || key === 'feedback') {
      window.open('mailto:shkim7025@gmail.com?subject=NewsRadar ' + (key === 'feedback' ? 'Feedback' : 'Contact'), '_blank');
    }
  };

  return (
    <DetailPage title="About" onBack={onBack}>
      {/* App identity */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 0 24px' }}>
        <div style={{ width: 48, height: 48, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'white', letterSpacing: '-0.04em' }}>NR</span>
        </div>
        <div>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--fg)', letterSpacing: '-0.03em', marginBottom: 2 }}>NewsRadar</p>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 8, letterSpacing: '0.2em', color: 'var(--muted)' }}>VERSION 1.0.0</p>
        </div>
      </div>

      <hr className="settings-rule" />

      {LINK_ITEMS.map(({ label, desc, key }) => (
        <button key={key} onClick={() => handleLink(key)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '14px 0', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', cursor: 'pointer', textAlign: 'left', transition: 'opacity 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.opacity = '0.55'}
          onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
          <div>
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, color: 'var(--fg)', marginBottom: 2 }}>{label}</p>
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--muted)' }}>{desc}</p>
          </div>
          <ChevronRight size={14} color="var(--muted)" />
        </button>
      ))}

      <p style={{ marginTop: 36, fontFamily: 'var(--font-mono)', fontSize: 8, letterSpacing: '0.22em', color: 'rgba(26,21,18,0.2)', textAlign: 'center' }}>
        © 2025 NEWSRADAR
      </p>
    </DetailPage>
  );
}

/* ── Main SettingsPage ───────────────────────────────────── */
export default function SettingsPage({ theme, setTheme, onImmersive, onRegisterBack }) {
  const [panel, setPanel] = useState(null);

  useEffect(() => { onImmersive?.(!!panel); }, [panel, onImmersive]);
  useEffect(() => {
    onRegisterBack?.(panel ? () => setPanel(null) : null);
  }, [panel, onRegisterBack]);

  if (panel === 'preferences')   return <PreferencesPanel onBack={() => setPanel(null)} theme={theme} setTheme={setTheme} />;
  if (panel === 'notifications') return <NotificationsPanel onBack={() => setPanel(null)} />;
  if (panel === 'about')         return <AboutPanel onBack={() => setPanel(null)} />;

  const MENU_ITEMS = [
    { Icon: Globe, title: 'PREFERENCES',  desc: 'Language · Appearance · Text Size', key: 'preferences' },
    { Icon: Bell,  title: 'NOTIFICATIONS', desc: 'Push · Daily Brief · Radar Updates', key: 'notifications' },
    { Icon: Info,  title: 'ABOUT',         desc: 'Version · Privacy · Contact',        key: 'about' },
  ];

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
        {/* Title + page num + theme toggle */}
        <div className="page-header__title-row" style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
            <span className="page-header__num">03</span>
            <div className="page-header__title-block">
              <h1 className="page-header__title">SETTINGS</h1>
              <p className="page-header__subtitle">Publisher's Office</p>
            </div>
          </div>
          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light')}
            aria-label="테마 전환"
            style={{
              display: 'inline-flex', alignItems: 'center',
              width: 60, height: 30, borderRadius: 15,
              background: theme === 'dark' ? 'var(--accent)' : 'var(--border)',
              border: 'none', cursor: 'pointer', padding: '3px',
              position: 'relative', transition: 'background 0.25s', flexShrink: 0,
            }}
          >
            <span style={{
              width: 22, height: 22, borderRadius: '50%', background: 'white',
              boxShadow: '0 1px 4px rgba(0,0,0,0.2)', position: 'absolute',
              left: theme === 'dark' ? 'calc(100% - 25px)' : theme === 'system' ? '50%' : '4px',
              transform: theme === 'system' ? 'translateX(-50%)' : 'none',
              transition: 'left 0.25s cubic-bezier(0.16,1,0.3,1)',
            }} />
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="settings-body">

        {/* Hero image */}
        <div style={{ height: 180, overflow: 'hidden', marginBottom: 20 }}>
          <img src={SETTINGS_HERO} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 30%' }} />
        </div>

        <p className="settings-intro">
          뉴스레이더를 당신의 방식으로 설정하고 관리하세요.
        </p>

        {/* Menu */}
        <div className="settings-menu">
          {MENU_ITEMS.map(({ Icon, title, desc, key }) => (
            <button key={key} className="settings-row" onClick={() => setPanel(key)}>
              <span className="settings-row__icon">
                <Icon size={20} strokeWidth={1.4} />
              </span>
              <span className="settings-row__body">
                <span className="settings-row__label">{title}</span>
                <span className="settings-row__sub">{desc}</span>
              </span>
              <ChevronRight size={14} className="settings-row__chevron" />
            </button>
          ))}
        </div>

        {/* Closing quote */}
        <div className="settings-quote">
          <div className="settings-quote__line" />
          <p className="settings-quote__text">
            Every edition begins with your perspective.<br />
            당신의 기준이 오늘의 브리프를 만듭니다.
          </p>
          <p className="settings-quote__sign">— NewsRadar Team</p>
          <div className="settings-quote__seal">
            <span className="settings-quote__seal-letter">NR</span>
          </div>
        </div>

        {/* Page footer */}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 40, paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 6.5, letterSpacing: '0.28em', color: 'rgba(26,21,18,0.2)', textTransform: 'uppercase', lineHeight: 1 }}>
            NEWSRADAR · PUBLISHER'S OFFICE
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 48, fontWeight: 800, color: 'rgba(26,21,18,0.05)', lineHeight: 1, userSelect: 'none' }}>
            03
          </span>
        </div>

      </div>
    </div>
  );
}
