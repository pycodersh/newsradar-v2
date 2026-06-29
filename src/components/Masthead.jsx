import { EDITION } from '../utils/edition';

/* ══════════════════════════════════════════
   Masthead — editorial page header
   Large page number · title · subtitle · description
   Optional English subline + circular stamp
══════════════════════════════════════════ */
export default function Masthead({
  number,            // '02' | '03'
  title,             // 'MY RADAR'
  subtitle,          // "Editor's Desk"
  description,       // editorial line(s)
  enLine,            // small English line, e.g. 'Curated only for you.'
  stamp,             // array of short lines for the circular stamp
  dateLabel = EDITION.dateEn,
  vol = EDITION.volLabel,
}) {
  return (
    <header className="masthead fade-up">
      <h1 className="masthead__title serif">{title}</h1>

      {subtitle && <p className="masthead__subtitle serif">{subtitle}</p>}

      {description && <p className="masthead__desc">{description}</p>}

      {enLine && <p className="masthead__enline serif">{enLine}</p>}

      {enLine && <hr className="rule-thick masthead__rule" />}
    </header>
  );
}
