import axios from 'axios';

// ── 카테고리 설정 ─────────────────────────────────────────────
// scenes: 각각 다른 시각적 장면 → 카테고리 내 다양성 보장
// 5장을 각자 다른 쿼리로 가져오면 "뉴욕 증권거래소 / 차트 / 금융지구 / 달러 / 중앙은행" 같은 다양성 확보
export const CATEGORY_CONFIG = {
  '세계': {
    key: 'world', emoji: '🌍',
    scenes: [
      'united nations general assembly hall aerial view',
      'diplomatic summit world leaders handshake',
      'aerial city skyline global metropolis',
      'container ship port global trade aerial',
      'satellite earth orbit space view',
    ],
  },
  '경제': {
    key: 'economy', emoji: '💰',
    scenes: [
      'new york stock exchange trading floor aerial',
      'wall street financial district skyscrapers',
      'federal reserve central bank building exterior',
      'global economy trade finance city',
      'currency exchange market trading',
    ],
  },
  '금융·투자': {
    key: 'finance', emoji: '📈',
    scenes: [
      'stock market trading screens multiple monitors analyst',
      'financial district aerial night city',
      'investment bank headquarters glass building',
      'data analytics trading floor professional',
      'cryptocurrency blockchain technology digital infrastructure',
    ],
  },
  '산업·기업': {
    key: 'industry', emoji: '⚙️',
    scenes: [
      'semiconductor chip factory clean room manufacturing',
      'industrial manufacturing plant aerial production',
      'logistics warehouse aerial supply chain',
      'corporate headquarters glass architecture exterior',
      'assembly line robot automation factory',
    ],
  },
  '정치': {
    key: 'politics', emoji: '🏛️',
    scenes: [
      'capitol building washington dc aerial',
      'parliament building government architecture',
      'diplomatic summit world leaders conference',
      'election government democracy architecture',
      'president podium official ceremony',
    ],
  },
  '국방·안보': {
    key: 'defense', emoji: '⚔️',
    scenes: [
      'fighter jet aircraft military aviation sky',
      'aircraft carrier navy warship ocean aerial',
      'missile defense military hardware',
      'military satellite radar aerial surveillance',
      'navy submarine defense technology',
    ],
  },
  '과학·기술': {
    key: 'tech', emoji: '🧬',
    scenes: [
      'data center server room rows blue light',
      'semiconductor chip wafer microchip closeup',
      'robot arm automation technology industrial',
      'quantum computer laboratory research',
      'artificial intelligence gpu chip technology',
    ],
  },
  '환경·에너지': {
    key: 'energy', emoji: '🌱',
    scenes: [
      'wind turbine farm aerial renewable energy',
      'solar panel field photovoltaic infrastructure',
      'oil refinery industrial petroleum facility aerial',
      'LNG terminal natural gas energy infrastructure',
      'hydroelectric dam power energy aerial',
    ],
  },
  '사회': {
    key: 'society', emoji: '⚖️',
    scenes: [
      'supreme court justice law architecture',
      'city urban aerial people community',
      'protest demonstration crowd public landmark',
      'humanitarian aid relief operation',
      'government social policy community',
    ],
  },
  '건강': {
    key: 'health', emoji: '🏥',
    scenes: [
      'pharmaceutical laboratory scientist research',
      'hospital medical center exterior architecture',
      'operating room surgeon medical team',
      'clinical trial laboratory microscope biotech',
      'medical imaging MRI scanner healthcare facility',
    ],
  },
  '문화·스포츠': {
    key: 'culture', emoji: '🎭',
    scenes: [
      'olympic stadium arena aerial sports',
      'concert hall performance stage dramatic lighting',
      'film festival cinema award ceremony',
      'museum architecture contemporary art aerial',
      'football soccer stadium aerial crowd',
    ],
  },
  '재난': {
    key: 'disaster', emoji: '🚨',
    scenes: [
      'rescue helicopter emergency operation aerial',
      'flood disaster aerial view relief',
      'wildfire aerial smoke landscape',
      'earthquake urban damage emergency response',
      'crisis command center operations professional',
    ],
  },
};

// ── 카테고리별 정적 폴백 이미지 (Pexels API 실패 시 사용) ──────
const STATIC_FALLBACKS = {
  '세계':        ['https://images.pexels.com/photos/466685/pexels-photo-466685.jpeg', 'https://images.pexels.com/photos/374870/pexels-photo-374870.jpeg'],
  '경제':        ['https://images.pexels.com/photos/534216/pexels-photo-534216.jpeg', 'https://images.pexels.com/photos/97906/pexels-photo-97906.jpeg'],
  '금융·투자':   ['https://images.pexels.com/photos/534216/pexels-photo-534216.jpeg', 'https://images.pexels.com/photos/2901209/pexels-photo-2901209.jpeg'],
  '산업·기업':   ['https://images.pexels.com/photos/1108101/pexels-photo-1108101.jpeg', 'https://images.pexels.com/photos/236722/pexels-photo-236722.jpeg'],
  '정치':        ['https://images.pexels.com/photos/374870/pexels-photo-374870.jpeg', 'https://images.pexels.com/photos/466685/pexels-photo-466685.jpeg'],
  '국방·안보':   ['https://images.pexels.com/photos/247763/pexels-photo-247763.jpeg', 'https://images.pexels.com/photos/1108101/pexels-photo-1108101.jpeg'],
  '과학·기술':   ['https://images.pexels.com/photos/1148820/pexels-photo-1148820.jpeg', 'https://images.pexels.com/photos/2599244/pexels-photo-2599244.jpeg'],
  '환경·에너지': ['https://images.pexels.com/photos/414837/pexels-photo-414837.jpeg', 'https://images.pexels.com/photos/356036/pexels-photo-356036.jpeg'],
  '사회':        ['https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg', 'https://images.pexels.com/photos/1287145/pexels-photo-1287145.jpeg'],
  '건강':        ['https://images.pexels.com/photos/2280547/pexels-photo-2280547.jpeg', 'https://images.pexels.com/photos/586056/pexels-photo-586056.jpeg'],
  '문화·스포츠': ['https://images.pexels.com/photos/1366919/pexels-photo-1366919.jpeg', 'https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg'],
  '재난':        ['https://images.pexels.com/photos/1287145/pexels-photo-1287145.jpeg', 'https://images.pexels.com/photos/247763/pexels-photo-247763.jpeg'],
};
const DEFAULT_FALLBACK = 'https://images.pexels.com/photos/1148820/pexels-photo-1148820.jpeg';

// ── 스토리지 키 ───────────────────────────────────────────────
const POOL_KEY      = 'nr_cover_pool_v2';   // { [categoryKey]: string[] }
const HISTORY_KEY   = 'nr_cover_hist_v2';   // { [categoryKey]: string[] } — 최근 사용 순서

const HISTORY_SIZE  = 2;   // 직전 N장 제외 (pool 확장 시 늘릴 것)
const POOL_SIZE     = 5;   // 카테고리당 목표 이미지 수

// ── 유틸 ─────────────────────────────────────────────────────
function loadJson(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; }
  catch { return {}; }
}
function saveJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

// ── 핵심: 중복 방지 랜덤 선택 ─────────────────────────────────
function randomWithoutRepeat(pool, history) {
  if (!pool?.length) return null;
  const excluded = new Set(history || []);
  const available = pool.filter(url => !excluded.has(url));
  const candidates = available.length ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// ── Pexels fetch (씬별 1장 — AI 선택 적용) ───────────────────
async function fetchSceneImage(query) {
  try {
    const { data } = await axios.get('/api/pexels-image', {
      params: { query, context: query },
      timeout: 12000,
    });
    return data?.imageUrl || null;
  } catch {
    return null;
  }
}

// 카테고리 전체 풀 채우기 (씬마다 다른 쿼리 → 다양성 보장)
async function buildPool(category) {
  const cfg = CATEGORY_CONFIG[category];
  if (!cfg) return [];
  const scenes = cfg.scenes.slice(0, POOL_SIZE);
  const results = await Promise.allSettled(scenes.map(fetchSceneImage));
  return results
    .filter(r => r.status === 'fulfilled' && r.value)
    .map(r => r.value);
}

// ── 공개 API ─────────────────────────────────────────────────

/**
 * 카테고리에 맞는 커버 이미지 URL 반환
 * - 첫 호출 시 Pexels에서 씬별 5장 fetch → localStorage 캐시
 * - 이후 캐시에서 중복 없이 랜덤 선택
 */
export async function getCoverImage(category) {
  if (!category || !CATEGORY_CONFIG[category]) return null;
  const key = CATEGORY_CONFIG[category].key;

  const pools   = loadJson(POOL_KEY);
  const history = loadJson(HISTORY_KEY);

  let pool = pools[key] || [];

  // 풀이 비었으면 채우기
  if (!pool.length) {
    pool = await buildPool(category);
    if (pool.length) {
      pools[key] = pool;
      saveJson(POOL_KEY, pools);
    }
  }

  // 풀이 여전히 비어 있으면 정적 폴백 사용
  if (!pool.length) {
    const fallbacks = STATIC_FALLBACKS[category];
    return fallbacks
      ? fallbacks[Math.floor(Math.random() * fallbacks.length)] + '?auto=compress&cs=tinysrgb&w=800'
      : DEFAULT_FALLBACK + '?auto=compress&cs=tinysrgb&w=800';
  }

  const chosen = randomWithoutRepeat(pool, history[key] || []);
  if (!chosen) return null;

  // 히스토리 업데이트 (최근 HISTORY_SIZE장 기억)
  const hist = [chosen, ...(history[key] || [])].slice(0, HISTORY_SIZE);
  history[key] = hist;
  saveJson(HISTORY_KEY, history);

  return chosen;
}

/**
 * 카테고리 풀 백그라운드 prefetch
 * 브리프 생성 전 카테고리가 확정되면 미리 채워두어 대기 시간 단축
 */
export async function prefetchCoverPool(category) {
  if (!category || !CATEGORY_CONFIG[category]) return;
  const key = CATEGORY_CONFIG[category].key;
  const pools = loadJson(POOL_KEY);
  if (pools[key]?.length >= POOL_SIZE) return;
  const pool = await buildPool(category);
  if (pool.length) {
    pools[key] = pool;
    saveJson(POOL_KEY, pools);
  }
}

/**
 * 풀 강제 초기화 (이미지 교체/갱신 시 사용)
 */
export function clearCoverPool(category) {
  const pools   = loadJson(POOL_KEY);
  const history = loadJson(HISTORY_KEY);
  if (category) {
    const key = CATEGORY_CONFIG[category]?.key;
    if (key) { delete pools[key]; delete history[key]; }
  } else {
    Object.keys(pools).forEach(k => delete pools[k]);
    Object.keys(history).forEach(k => delete history[k]);
  }
  saveJson(POOL_KEY, pools);
  saveJson(HISTORY_KEY, history);
}

/** 이모지 반환 */
export function getCategoryEmoji(category) {
  return CATEGORY_CONFIG[category]?.emoji || '📰';
}

/** 유효 카테고리 여부 */
export function isValidCategory(cat) {
  return !!CATEGORY_CONFIG[cat];
}

/** 카테고리 목록 */
export const CATEGORY_LIST = Object.keys(CATEGORY_CONFIG);
