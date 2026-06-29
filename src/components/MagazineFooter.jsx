/* ══════════════════════════════════════════
   MagazineFooter — colophon on every page
══════════════════════════════════════════ */
export default function MagazineFooter() {
  return (
    <footer className="mag-footer">
      <hr className="rule mag-footer__rule" />
      <div className="mag-footer__row">
        <div className="mag-footer__brand">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <p className="mag-footer__name serif">NewsRadar</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-4)', textTransform: 'uppercase' }}>AI News Intelligence</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
