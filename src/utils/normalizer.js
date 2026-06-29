// ── 띄어쓰기 자동 보정 ─────────────────────────────────────────
const SPACE_FIXES = {
  'space x': 'SpaceX',
  'open ai': 'OpenAI',
  'open a i': 'OpenAI',
  'chat gpt': 'ChatGPT',
  'chat g p t': 'ChatGPT',
  'gpt 4': 'GPT-4',
  'gpt4': 'GPT-4',
  'gpt 4o': 'GPT-4o',
  'gpt 3': 'GPT-3',
  'gpt3': 'GPT-3',
  'f d a': 'FDA',
  'f.d.a': 'FDA',
  'u s a': 'USA',
  'u s': 'US',
  'a i': 'AI',
  'i p o': 'IPO',
  'c e o': 'CEO',
  'c f o': 'CFO',
  'a m d': 'AMD',
  'n v i d i a': 'Nvidia',
  'semi conductor': 'semiconductor',
  'block chain': 'blockchain',
  'bit coin': 'Bitcoin',
  'ether eum': 'Ethereum',
};

// ── Alias 사전 ─────────────────────────────────────────────────
// value: 검색 시 추가할 확장 쿼리 (OR 검색용)
export const ALIAS_EXPAND = {
  'fda':      'FDA "Food and Drug Administration"',
  'fed':      'Fed "Federal Reserve" FOMC',
  'fomc':     'FOMC "Federal Reserve" Fed',
  'meta':     'Meta Facebook',
  'facebook': 'Facebook Meta',
  'x':        'X Twitter',
  'twitter':  'Twitter X',
  'tesla':    'Tesla TSLA',
  'tsla':     'TSLA Tesla',
  'nvidia':   'Nvidia NVDA',
  'nvda':     'NVDA Nvidia',
  'apple':    'Apple AAPL',
  'google':   'Google Alphabet GOOGL',
  'alphabet': 'Alphabet Google GOOGL',
  'amazon':   'Amazon AMZN AWS',
  'microsoft':'Microsoft MSFT Azure',
  'openai':   'OpenAI ChatGPT GPT',
  'chatgpt':  'ChatGPT OpenAI GPT',
  'us':       'US USA "United States" America',
  'usa':      'USA US "United States" America',
  'eu':       'EU "European Union" Europe',
  'uk':       'UK Britain "United Kingdom" England',
  'opec':     'OPEC oil "crude oil" "oil price"',
  'bitcoin':  'Bitcoin BTC crypto cryptocurrency',
  'btc':      'BTC Bitcoin crypto',
  'ethereum': 'Ethereum ETH crypto',
  'spacex':   'SpaceX "Space X" Elon Musk',
  'samsung':  '삼성 Samsung',
  'hyundai':  '현대 Hyundai',
  'kakao':    '카카오 Kakao',
  'naver':    '네이버 Naver',
  'sk':       'SK SK하이닉스 SK텔레콤',
  'lg':       'LG LG전자 LG에너지솔루션',
};

// ── 자동완성 후보 ──────────────────────────────────────────────
export const SUGGESTIONS = [
  // Tech & AI
  'OpenAI', 'ChatGPT', 'GPT-4', 'Claude', 'Gemini', 'Anthropic',
  'Nvidia', 'AMD', 'Intel', 'TSMC', 'Semiconductor',
  'Apple', 'Google', 'Microsoft', 'Meta', 'Amazon', 'Tesla', 'SpaceX',
  'AI', 'Machine Learning', 'LLM',
  // Finance & Economy
  'Fed', 'FOMC', 'CPI', 'GDP', 'Inflation', 'Interest Rate',
  'Bitcoin', 'Ethereum', 'Crypto', 'S&P 500', 'Nasdaq',
  'IPO', 'M&A',
  // Geopolitics
  'Ukraine', 'Russia', 'China', 'US', 'Iran', 'Israel', 'North Korea',
  'NATO', 'UN', 'G7', 'BRICS',
  // Energy
  'OPEC', 'Oil', 'Gas', 'Renewable Energy', 'Nuclear',
  // Health & Science
  'FDA', 'WHO', 'Vaccine', 'Biotech', 'Cancer',
  // Korean
  '삼성', '현대', 'SK하이닉스', 'LG', '카카오', '네이버',
  '반도체', '인공지능', '금리', '환율', '부동산', '주식',
  '미국', '중국', '일본', '유럽', '북한', '한국경제',
];

// ── 키워드 정규화 ──────────────────────────────────────────────
export function normalizeKeyword(raw) {
  if (!raw) return '';
  // 1. 탭·줄바꿈 → 공백, 중복 공백 제거, trim
  let s = raw.replace(/[\t\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
  // 2. 띄어쓰기 오류 보정 (소문자 기준 매칭)
  const lower = s.toLowerCase();
  if (SPACE_FIXES[lower]) s = SPACE_FIXES[lower];
  return s;
}

// ── 검색 쿼리 확장 (Alias 포함) ──────────────────────────────
export function expandQuery(keyword) {
  const lower = keyword.toLowerCase().trim();
  return ALIAS_EXPAND[lower] || keyword;
}

// ── 자동완성 필터 ──────────────────────────────────────────────
export function getSuggestions(input, existing = []) {
  if (!input || input.length < 1) return [];
  const q = input.toLowerCase();
  return SUGGESTIONS
    .filter(s => s.toLowerCase().startsWith(q) && !existing.includes(s))
    .slice(0, 5);
}

// ── 검색 재시도용 변형 생성 ────────────────────────────────────
// 순서: [alias확장, 원본정규화, 공백제거]
export function getSearchVariants(keywords) {
  const normalized = keywords.map(normalizeKeyword);
  const expanded   = normalized.map(expandQuery);
  const noSpace    = normalized.map(k => k.replace(/\s+/g, ''));

  const variants = [];
  // 1. alias 확장 버전
  variants.push(expanded.join('&'));
  // 2. 원본 정규화 버전 (확장과 다를 때만)
  const base = normalized.join('&');
  if (base !== variants[0]) variants.push(base);
  // 3. 공백 제거 버전 (앞 둘과 다를 때만)
  const ns = noSpace.join('&');
  if (!variants.includes(ns)) variants.push(ns);

  return variants; // 중복 없는 최대 3개
}

// ── 키워드 배열 정리 (중복·빈값 제거) ──────────────────────────
export function deduplicateKeywords(kws) {
  const seen = new Set();
  return kws
    .map(k => normalizeKeyword(k))
    .filter(k => {
      if (!k) return false;
      const lower = k.toLowerCase();
      if (seen.has(lower)) return false;
      seen.add(lower);
      return true;
    });
}
