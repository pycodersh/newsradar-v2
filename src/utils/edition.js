/* ══════════════════════════════════════════
   Edition — magazine Volume + publication date
   VOL.1 = July 2025 → VOL.12 = June 2026
══════════════════════════════════════════ */

const BASE_YEAR  = 2025;
const BASE_MONTH = 6; // 0-indexed → July

/** { vol, monthEn, dateEn, dateKo } */
export function getEdition(date = new Date()) {
  const vol = Math.max(
    1,
    (date.getFullYear() - BASE_YEAR) * 12 + (date.getMonth() - BASE_MONTH) + 1,
  );
  const monthEn = date.toLocaleDateString('en-US', { month: 'long' });
  const dateEn  = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const dateKo  = date.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  return {
    vol,
    volLabel: `VOL.${vol}`,
    monthEn,
    dateEn,
    dateKo,
  };
}

export const EDITION = getEdition();
