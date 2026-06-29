import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { parseStringPromise } from 'xml2js';
import Anthropic from '@anthropic-ai/sdk';
import webpush from 'web-push';
import { readdir, stat } from 'fs/promises';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn('[NewsRadar] WARNING: ANTHROPIC_API_KEY is not set. AI endpoints will fail.');
} else {
  console.log('[NewsRadar] ANTHROPIC_API_KEY found.');
}
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// VAPID 설정 (환경변수에서 로드)
const VAPID_PUBLIC  = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;
if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails('mailto:newsradar@local.dev', VAPID_PUBLIC, VAPID_PRIVATE);
}

// 구독자 저장 (메모리, 재시작 시 초기화)
const subscriptions = new Map();

// VAPID 공개키 반환
app.get('/api/vapid-public-key', (req, res) => {
  res.json({ key: VAPID_PUBLIC });
});

// 푸시 구독 등록
app.post('/api/subscribe', (req, res) => {
  const sub = req.body;
  if (!sub?.endpoint) return res.status(400).json({ error: 'invalid subscription' });
  subscriptions.set(sub.endpoint, sub);
  res.json({ ok: true });
});

// 푸시 구독 해제
app.delete('/api/subscribe', (req, res) => {
  const { endpoint } = req.body;
  if (endpoint) subscriptions.delete(endpoint);
  res.json({ ok: true });
});

// 모든 구독자에게 푸시 전송
async function sendPush(payload) {
  const dead = [];
  for (const [endpoint, sub] of subscriptions) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) dead.push(endpoint);
    }
  }
  dead.forEach(e => subscriptions.delete(e));
}

// 한국어 키워드 → 영어 번역 테이블
const KO_TO_EN = {
  '삼성전자': 'Samsung Electronics',
  '삼성': 'Samsung',
  'SK하이닉스': 'SK Hynix',
  'LG전자': 'LG Electronics',
  'LG': 'LG',
  '현대자동차': 'Hyundai Motor',
  '현대차': 'Hyundai Motor',
  '기아': 'Kia',
  '카카오': 'Kakao',
  '네이버': 'Naver',
  '셀트리온': 'Celltrion',
  '네이처셀': 'Nature Cell',
  '한화': 'Hanwha',
  '포스코': 'POSCO',
  'KB금융': 'KB Financial',
  '신한금융': 'Shinhan Financial',
  '하이브': 'HYBE',
  'BTS': 'BTS',
  '쿠팡': 'Coupang',
  '크래프톤': 'Krafton',
  '엔씨소프트': 'NCSoft',
  '넥슨': 'Nexon',
  '미국': 'United States',
  '중국': 'China',
  '일본': 'Japan',
  '북한': 'North Korea',
  '이란': 'Iran',
  '러시아': 'Russia',
  '우크라이나': 'Ukraine',
  '트럼프': 'Trump',
  '반도체': 'semiconductor',
  'AI': 'AI',
  '인공지능': 'artificial intelligence',
  '전기차': 'electric vehicle',
  '배터리': 'battery',
  '금리': 'interest rate',
  '주식': 'stock',
  '코스피': 'KOSPI',
  '금': 'gold',
  '은': 'silver',
  '원유': 'crude oil',
  '유가': 'oil price',
  '환율': 'exchange rate',
  '달러': 'dollar',
  '엔화': 'yen',
  '위안': 'yuan',
  '인플레이션': 'inflation',
  '물가': 'inflation CPI',
  '부동산': 'real estate',
  '채권': 'bond',
  '원자재': 'commodities',
  '무역': 'trade',
  '관세': 'tariff',
  '수출': 'export',
  '수입': 'import',
};

function toEnglishQuery(query) {
  let result = query;
  // 긴 단어 먼저 치환 (부분 매칭 오류 방지)
  const sorted = Object.keys(KO_TO_EN).sort((a, b) => b.length - a.length);
  for (const ko of sorted) {
    result = result.replace(new RegExp(ko, 'g'), KO_TO_EN[ko]);
  }
  return result;
}

// 단일 언어로 Google News RSS 가져오기
async function fetchRSS(searchQuery, lang) {
  const encoded = encodeURIComponent(searchQuery);
  const locale = lang === 'en'
    ? 'hl=en&gl=US&ceid=US:en'
    : 'hl=ko&gl=KR&ceid=KR:ko';
  const url = `https://news.google.com/rss/search?q=${encoded}&${locale}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsRadar/1.0)' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];

  const xml = await res.text();
  const parsed = await parseStringPromise(xml, { explicitArray: false });
  const items = parsed?.rss?.channel?.item;
  if (!items) return [];

  return (Array.isArray(items) ? items : [items]).map(item => {
    // 이미지 추출 우선순위:
    // 1. media:thumbnail / media:content
    // 2. enclosure
    // 3. description 내 <img src>
    let imageUrl = null;

    const media = item['media:thumbnail'] || item['media:content'];
    if (media) {
      imageUrl = media?.$ ?.url || media?.[0]?.$ ?.url || null;
    }

    if (!imageUrl && item.enclosure?.$ ?.url && item.enclosure?.$ ?.type?.startsWith('image')) {
      imageUrl = item.enclosure.$.url;
    }

    if (!imageUrl && item.description) {
      const m = item.description.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m) imageUrl = m[1];
    }

    // Google 리다이렉트 URL은 제외
    if (imageUrl && (imageUrl.includes('google.com') && !imageUrl.includes('googleusercontent'))) {
      imageUrl = null;
    }

    return {
      title: item.title?.replace(/ - [^-]+$/, '') || '',
      source: item.source?._ || item.source || '알 수 없음',
      link: item.link || '#',
      pubDate: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
      description: item.description?.replace(/<[^>]+>/g, '').slice(0, 500) || '',
      imageUrl,
      lang,
    };
  });
}

// 네이버 뉴스 검색 API
async function fetchNaverNews(query, maxDays = 30) {
  const clientId     = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;
  if (!clientId || !clientSecret) return [];

  const terms = query.split('&').map(t => t.trim()).filter(Boolean);
  const searchQuery = terms.join(' '); // 네이버는 공백 = AND 검색

  try {
    const res = await fetch(
      `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(searchQuery)}&display=30&sort=date`,
      { headers: { 'X-Naver-Client-Id': clientId, 'X-Naver-Client-Secret': clientSecret }, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const cutoff = Date.now() - maxDays * 24 * 60 * 60 * 1000;

    return (data.items || [])
      .filter(item => new Date(item.pubDate).getTime() >= cutoff)
      .map((item, idx) => ({
        id: `naver-${query}-${idx}-${Date.now()}`,
        title: item.title.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
        source: item.originallink ? new URL(item.originallink).hostname.replace(/^www\./, '') : '네이버뉴스',
        link: item.originallink || item.link,
        pubDate: new Date(item.pubDate).toISOString(),
        description: item.description.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').slice(0, 500),
        imageUrl: null,
        lang: 'ko',
        query,
        terms,
      }));
  } catch { return []; }
}

// 기사 스코어링: 키워드 매칭 × 10 + 최신도 + 출처 가중치
function scoreArticle(article, terms) {
  const text = (article.title + ' ' + article.description).toLowerCase();
  const enTerms = terms.map(t => toEnglishQuery(t).toLowerCase());
  const matched = terms.filter((t, i) =>
    text.includes(t.toLowerCase()) || text.includes(enTerms[i])
  ).length;
  const ageHours = (Date.now() - new Date(article.pubDate).getTime()) / 3600000;
  const recency  = Math.max(0, 5 - Math.floor(ageHours / 24)); // 0~5점 (5일 이내)
  return matched * 10 + recency;
}

// 스코어 기준 TOP N 선별 (출처당 최대 2건)
function selectTopArticles(articles, terms, limit = 10) {
  const scored = articles.map(a => ({ ...a, _score: scoreArticle(a, terms) }));
  scored.sort((a, b) => b._score - a._score || new Date(b.pubDate) - new Date(a.pubDate));

  const sourceCnt = {};
  const result = [];
  for (const art of scored) {
    if (result.length >= limit) break;
    const src = art.source || '';
    if ((sourceCnt[src] || 0) >= 2) continue;
    sourceCnt[src] = (sourceCnt[src] || 0) + 1;
    const { _score, ...clean } = art;
    result.push(clean);
  }
  return result;
}

// Google News RSS로 뉴스 가져오기 (한국 + 영문 동시)
async function fetchGoogleNews(query, maxDays = 7) {
  const terms = query.split('&').map(t => t.trim()).filter(Boolean);
  // 멀티 키워드는 OR 검색 → 각 키워드 관련 기사를 모두 수집
  const searchQuery = terms.length > 1 ? terms.join(' OR ') : terms[0];

  const enQuery = toEnglishQuery(searchQuery);
  const useEnTranslation = enQuery !== searchQuery;

  const [koItems, enItems] = await Promise.allSettled([
    fetchRSS(searchQuery, 'ko'),
    fetchRSS(useEnTranslation ? enQuery : searchQuery, 'en'),
  ]);

  const ko = koItems.status === 'fulfilled' ? koItems.value : [];
  const en = enItems.status === 'fulfilled' ? enItems.value : [];

  const seen = new Set();
  let merged = [];
  for (const item of [...ko, ...en]) {
    if (!seen.has(item.link)) { seen.add(item.link); merged.push(item); }
  }

  // AND 필터: 모든 키워드가 기사 안에 포함된 것만 통과
  // 결과가 3건 미만이면 "N-1개 이상"으로 자동 완화
  if (terms.length > 1) {
    const enTerms = terms.map(t => toEnglishQuery(t).toLowerCase());
    const matchCount = (item) => {
      const text = (item.title + ' ' + item.description).toLowerCase();
      return terms.filter((t, i) =>
        text.includes(t.toLowerCase()) || text.includes(enTerms[i])
      ).length;
    };
    // 전체 AND 시도
    let filtered = merged.filter(item => matchCount(item) === terms.length);
    // 결과 부족 시 N-1개 이상으로 완화
    if (filtered.length < 3 && terms.length > 2) {
      filtered = merged.filter(item => matchCount(item) >= terms.length - 1);
    }
    // 그래도 부족하면 과반수 이상
    if (filtered.length < 3) {
      const threshold = Math.ceil(terms.length / 2);
      filtered = merged.filter(item => matchCount(item) >= threshold);
    }
    merged = filtered;
  }

  // 날짜 필터: maxDays=0 이면 전체, 아니면 cutoff 적용 후 3건 미만 시 30일 확장
  const cutoff = (days) => Date.now() - days * 24 * 60 * 60 * 1000;

  let filtered = merged.filter(item => new Date(item.pubDate) >= cutoff(maxDays));
  if (filtered.length < 3) {
    filtered = merged.filter(item => new Date(item.pubDate) >= cutoff(Math.max(maxDays, 30)));
  }

  return filtered.slice(0, 20).map((item, idx) => ({
    id: `${query}-${idx}-${Date.now()}`,
    ...item,
    query,
    isAnd: terms.length > 1,
    terms,
  }));
}

// 서버 측 뉴스 캐시 (폴링용)
const newsCache = new Map(); // topic → Set(link)

// 뉴스 목록 API
app.get('/api/news', async (req, res) => {
  const { topics, poll, days } = req.query;
  if (!topics) return res.json([]);

  const topicList = topics.split(',').filter(Boolean);
  const parsedDays = parseInt(days);
  const maxDays = Math.min(parsedDays || 7, 180);

  try {
    const results = await Promise.allSettled(topicList.map(t => fetchGoogleNews(t, maxDays)));
    const allNews = results
      .filter(r => r.status === 'fulfilled')
      .flatMap(r => r.value);

    allNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

    // poll=1 일 때: 새 기사 감지 → 푸시 전송
    if (poll === '1' && subscriptions.size > 0) {
      const newArticles = [];
      for (const item of allNews) {
        const key = item.query;
        if (!newsCache.has(key)) newsCache.set(key, new Set());
        const cache = newsCache.get(key);
        if (!cache.has(item.link)) {
          cache.add(item.link);
          newArticles.push(item);
        }
      }
      if (newArticles.length > 0) {
        const first = newArticles[0];
        await sendPush({
          title: `📡 [${first.query}] 새 뉴스 ${newArticles.length}건`,
          body: first.title,
          url: first.link,
          tag: 'newsradar-new',
          badgeCount: newArticles.length,
        });
      }
    } else if (poll !== '1') {
      // 최초 로드: 캐시 초기화
      for (const item of allNews) {
        const key = item.query;
        if (!newsCache.has(key)) newsCache.set(key, new Set());
        newsCache.get(key).add(item.link);
      }
    }

    res.json(allNews);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// OG 이미지 캐시 (메모리)
const ogCache = new Map();

// 구글 도메인 이미지 여부 판단 (encrypted-tbn = 실제 기사 썸네일, 허용)
function isGoogleImage(url) {
  if (!url) return false;
  if (url.includes('encrypted-tbn')) return false; // Google 기사 썸네일 CDN, 허용
  return /google\.com|gstatic\.com|googleusercontent\.com\/news/i.test(url);
}

// URL에서 OG 이미지 추출
async function extractOGImage(targetUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
      },
    });
    clearTimeout(timer);

    // 실제로 도달한 최종 URL (리다이렉트 후)
    const finalUrl = response.url;
    const html = await response.text();

    // 구글 뉴스 페이지에 머문 경우 → HTML에서 실제 기사 URL 추출 후 재시도
    if (finalUrl.includes('news.google.com')) {
      const redirect =
        html.match(/window\.location\s*=\s*["']([^"']{20,})["']/)?.[1] ||
        html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^;]+;\s*url=["']?([^"'\s>]+)/i)?.[1] ||
        html.match(/href=["'](https?:\/\/(?!news\.google\.com)[^"']+)["'][^>]*>여기/i)?.[1];
      if (redirect) return extractOGImage(redirect);
      return null;
    }

    let imageUrl = null;

    // og:image
    const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
                 || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    if (ogMatch) imageUrl = ogMatch[1];

    // twitter:image
    if (!imageUrl) {
      const twMatch = html.match(/<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i)
                   || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image/i);
      if (twMatch) imageUrl = twMatch[1];
    }

    // 상대경로 → 절대경로 변환
    if (imageUrl && !imageUrl.startsWith('http')) {
      const base = new URL(finalUrl);
      imageUrl = imageUrl.startsWith('/')
        ? `${base.protocol}//${base.host}${imageUrl}`
        : `${base.protocol}//${base.host}/${imageUrl}`;
    }

    // HTML 엔티티 디코딩 (&amp; 등)
    if (imageUrl) imageUrl = imageUrl.replace(/&amp;/g, '&');

    // 유효하지 않은 이미지 필터링
    if (imageUrl && (
      isGoogleImage(imageUrl) ||
      /\b1x1\b|pixel|tracking|blank|spacer/i.test(imageUrl) ||
      imageUrl.endsWith('.gif')
    )) imageUrl = null;

    return imageUrl || null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

// Pexels 이미지 검색 API
app.get('/api/pexels-image', async (req, res) => {
  const { query, context } = req.query;
  if (!query) return res.json({ imageUrl: null, images: [] });
  if (!process.env.PEXELS_API_KEY) return res.json({ imageUrl: null, images: [] });
  try {
    const r = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=15&orientation=landscape`,
      { headers: { Authorization: process.env.PEXELS_API_KEY } }
    );
    const data = await r.json();
    const photos = (data.photos || []);

    // 해상도·비율 필터
    const filtered = photos
      .filter(p => p.width >= 1280 && (p.height > 0 ? p.width / p.height : 0) >= 1.2)
      .map(p => ({ ...p, _score: scorePexelsPhoto(p) }))
      .sort((a, b) => b._score - a._score);

    const candidates = filtered.length ? filtered : photos.filter(p => p.width > p.height);
    if (!candidates.length) return res.json({ imageUrl: null, images: [] });

    // AI 픽
    const top = candidates.slice(0, 5);
    const aiPick = context ? await aiPickBestPhoto(top, context) : null;
    const best = aiPick || top[0];
    const imageUrl = best?.src?.large2x || best?.src?.large || null;

    const images = candidates.slice(0, 5).map(p => p.src?.large2x || p.src?.large).filter(Boolean);
    res.json({ imageUrl, images });
  } catch {
    res.json({ imageUrl: null, images: [] });
  }
});

// ── Hero Cover Image — Editorial quality, 30-50 candidates ─────────────────

// 배제 패턴: 노트북·키보드·코딩·사무실·인물 등 editorial cover에 부적합
const FORBIDDEN_HERO_ALT = /\b(laptop|notebook|keyboard|typing|office|coffee|latte|coding|coder|programmer|developer|programming|desk|computer screen|monitor setup|smartphone|mobile phone|cellphone|selfie|portrait|smiling|handshake|business meeting|conference room|whiteboard|sticky note|person using|woman using|man using|people working|coworkers|colleagues|team work|workspace|remote work|work from home|wfh)\b/i;

// 카테고리별 기본 editorial 쿼리 (Claude API 없을 때 fallback)
const HERO_FALLBACK_QUERIES = {
  '기술·AI':     ['data center server room dramatic', 'semiconductor chip wafer cleanroom', 'robot automation industrial factory', 'fiber optic cable network blue', 'artificial intelligence gpu chip'],
  '경제·금융':   ['stock exchange trading floor aerial', 'financial district skyscrapers night', 'container port global trade aerial', 'central bank building exterior', 'wall street finance city'],
  '국제·지정학': ['diplomatic summit world leaders', 'united nations assembly hall aerial', 'military aircraft fighter jet', 'city aerial skyline global', 'satellite earth orbit space'],
  '정치·사회':   ['capitol building government aerial', 'parliament architecture exterior', 'city aerial urban landscape', 'government building monument', 'election hall political ceremony'],
  '보건·과학':   ['pharmaceutical laboratory scientist', 'hospital medical facility exterior', 'microscope biotech research lab', 'clinical trial laboratory', 'medical imaging scanner hospital'],
  '산업·에너지': ['wind turbine farm aerial sunset', 'oil refinery industrial night', 'solar panel field photovoltaic', 'industrial port crane aerial', 'hydroelectric dam power aerial'],
};

// Claude Haiku로 헤드라인에서 editorial 검색 쿼리 5개 생성
async function generateHeroQueries(headline, category) {
  const fallback = HERO_FALLBACK_QUERIES[category]
    || HERO_FALLBACK_QUERIES['기술·AI'];

  if (!process.env.ANTHROPIC_API_KEY || !headline) return fallback;

  try {
    const msg = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 250,
      messages: [{ role: 'user', content: `Generate 5 Pexels editorial image search queries for this news article:\nHeadline: "${headline}"\nCategory: ${category || 'news'}\n\nRules:\n- Each query: 3-6 English words\n- Style: journalistic, editorial, photojournalism\n- Prefer: aerial cities, factories, data centers, trading floors, satellites, laboratories, military hardware, infrastructure\n- Avoid keywords: laptop, keyboard, office, coffee, coding, person, selfie, meeting, whiteboard\n- Be specific (e.g. "AI warfare drone military" not just "AI")\n\nReturn JSON array of 5 strings only. No explanation.` }],
    });
    const raw = (msg.content[0]?.text || '').trim();
    const m = raw.match(/\[[\s\S]*?\]/);
    if (m) {
      const queries = JSON.parse(m[0]).filter(q => typeof q === 'string').slice(0, 5);
      if (queries.length >= 3) return queries;
    }
  } catch { /* fallback */ }
  return fallback;
}

// Hero 이미지 후보 수집: 쿼리 5개 × 8장 → 필터 → 최대 50장 반환
app.get('/api/hero-image', async (req, res) => {
  const { headline, category, count } = req.query;
  const wantCount = Math.min(parseInt(count) || 1, 50);
  if (!process.env.PEXELS_API_KEY) return res.json({ imageUrl: null, candidates: [], queries: [] });

  try {
    const queries = await generateHeroQueries(headline || '', category || '');

    // 쿼리별 병렬 Pexels 요청 (per_page=10)
    const fetches = await Promise.allSettled(
      queries.map(q =>
        fetch(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=10&orientation=landscape`,
          { headers: { Authorization: process.env.PEXELS_API_KEY } }
        ).then(r => r.json())
      )
    );

    // 후보 수집 + 필터
    const seen = new Set();
    const photos = [];
    for (const r of fetches) {
      if (r.status !== 'fulfilled') continue;
      for (const p of (r.value.photos || [])) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const ratio = p.height > 0 ? p.width / p.height : 0;
        // 해상도 1920+ & 비율 1.4+ (16:9 이상 와이드) & alt 금지어 없음
        if (p.width < 1920 || ratio < 1.4) continue;
        if (FORBIDDEN_HERO_ALT.test(p.alt || '')) continue;
        photos.push({ ...p, _score: scorePexelsPhoto(p) });
      }
    }

    // 점수 내림차순 정렬
    photos.sort((a, b) => b._score - a._score);

    if (wantCount === 1) {
      // 운영 모드: AI가 상위 5장 중 최적 1장 선택
      const top = photos.slice(0, 5);
      const aiPick = headline ? await aiPickBestPhoto(top, headline) : null;
      const best = aiPick || top[0];
      const imageUrl = best?.src?.large2x || best?.src?.large || null;
      return res.json({ imageUrl, candidates: imageUrl ? [imageUrl] : [], queries });
    }

    // 테스트 모드: URL 중복 제거 후 최대 50장 반환
    const candidates = [
      ...new Set(
        photos.slice(0, wantCount * 2)
          .map(p => p.src?.large2x || p.src?.large)
          .filter(Boolean)
      )
    ].slice(0, wantCount);

    res.json({ imageUrl: candidates[0] || null, candidates, queries });
  } catch (e) {
    console.error('[hero-image]', e.message);
    res.json({ imageUrl: null, candidates: [], queries: [] });
  }
});

// ── Hero Cover 라이브러리 스캔 ────────────────────────────────
// public/hero/ 하위 폴더를 자동 스캔 → { AI: ['/hero/AI/01.jpg', ...], ... }
// 이미지 추가/삭제 시 코드 변경 없이 자동 반영
app.get('/api/hero-library', async (req, res) => {
  const heroDir = path.join(__dirname, 'public', 'hero');
  try {
    const folders = await readdir(heroDir);
    const library = {};
    await Promise.all(
      folders.map(async folder => {
        const folderPath = path.join(heroDir, folder);
        const s = await stat(folderPath).catch(() => null);
        if (!s?.isDirectory()) return;
        const files = await readdir(folderPath);
        const imgs = files
          .filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f))
          .sort()
          .map(f => `/hero/${folder}/${f}`);
        if (imgs.length) library[folder] = imgs;
      })
    );
    res.json(library);
  } catch {
    res.json({});
  }
});

// OG 이미지 조회 API
app.get('/api/og-image', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.json({ imageUrl: null });

  if (ogCache.has(url)) return res.json({ imageUrl: ogCache.get(url) });

  const imageUrl = await extractOGImage(url);
  ogCache.set(url, imageUrl);
  res.json({ imageUrl });
});

// AI 요약 API
app.post('/api/summarize', async (req, res) => {
  const { title, description, source } = req.body;
  if (!title) return res.status(400).json({ error: 'title required' });

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      system: '당신은 뉴스 요약 전문가입니다. 간결하고 명확한 한국어로 답변해주세요.',
      messages: [
        {
          role: 'user',
          content: `다음 뉴스를 분석해주세요:

제목: ${title}
출처: ${source}
내용: ${description || '(내용 없음)'}

아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):
{
  "summary": "4~5문장으로 뉴스의 배경, 핵심 내용, 의미 또는 영향까지 설명하는 요약",
  "keywords": ["키워드1", "키워드2", "키워드3", "키워드4", "키워드5"],
  "sentiment": "positive" | "negative" | "neutral",
  "importance": "high" | "medium" | "low"
}`,
        },
      ],
    });

    const text = message.content[0].text.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Invalid JSON response');

    const data = JSON.parse(jsonMatch[0]);
    res.json(data);
  } catch (err) {
    console.error('Summarize error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 외부 크론이 호출하는 push 전용 엔드포인트 (앱이 꺼져 있어도 알림 전송)
app.get('/api/cron-push', async (req, res) => {
  const token = req.query.token;
  if (process.env.CRON_TOKEN && token !== process.env.CRON_TOKEN) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  if (subscriptions.size === 0) return res.json({ sent: 0, reason: 'no subscribers' });

  const topics = [...new Set([...newsCache.keys()])];
  if (topics.length === 0) return res.json({ sent: 0, reason: 'no topics cached' });

  try {
    const results = await Promise.allSettled(topics.map(t => fetchGoogleNews(t, 1)));
    const allNews = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);

    const newArticles = [];
    for (const item of allNews) {
      const cache = newsCache.get(item.query);
      if (cache && !cache.has(item.link)) {
        cache.add(item.link);
        newArticles.push(item);
      }
    }

    if (newArticles.length > 0) {
      const first = newArticles[0];
      await sendPush({
        title: `📡 [${first.query}] 새 뉴스 ${newArticles.length}건`,
        body: first.title,
        url: first.link,
        tag: 'newsradar-cron',
        badgeCount: newArticles.length,
      });
    }
    res.json({ sent: newArticles.length, subscribers: subscriptions.size });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
// V2 ENDPOINTS — Issue Intelligence Platform
// ═══════════════════════════════════════════

function deduplicateArticles(articles) {
  const seen = new Map();
  const result = [];
  for (const art of articles) {
    const key = art.title.toLowerCase()
      .replace(/[^\w\s가-힣]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 55);
    if (!seen.has(key)) { seen.set(key, true); result.push(art); }
  }
  return result;
}

function scoreImportance(articles) {
  const count = articles.length;
  const latest = Math.max(...articles.map(a => new Date(a.pubDate).getTime()));
  const hoursAgo = (Date.now() - latest) / 3600000;
  const score = count * 10 - hoursAgo * 0.4;
  if (count >= 5 || score > 45) return 'high';
  if (count >= 2 || score > 15) return 'medium';
  return 'low';
}

// Issues API — grouped, deduped, scored TOP 10
app.get('/api/issues', async (req, res) => {
  const { topics, days } = req.query;
  if (!topics) return res.json([]);
  const topicList = topics.split(',').filter(Boolean);
  const parsedDays = parseInt(days);
  const maxDays = Math.min(parsedDays || 7, 180);
  try {
    const issues = [];
    await Promise.allSettled(topicList.map(async (t) => {
      const terms = t.split('&').map(s => s.trim()).filter(Boolean);

      // Google + 네이버 병렬 수집
      const [googleArts, naverArts] = await Promise.allSettled([
        fetchGoogleNews(t, maxDays),
        fetchNaverNews(t, maxDays),
      ]);
      const google = googleArts.status === 'fulfilled' ? googleArts.value : [];
      const naver  = naverArts.status  === 'fulfilled' ? naverArts.value  : [];

      // 합산 & 중복 제거
      const seen = new Set();
      const combined = [];
      for (const art of [...google, ...naver]) {
        if (!seen.has(art.link)) { seen.add(art.link); combined.push(art); }
      }
      if (!combined.length) return;

      const deduped = deduplicateArticles(combined);
      // 스코어 기반 TOP 10 선별
      const top = selectTopArticles(deduped, terms, 10);
      const importance = scoreImportance(top);
      const lead = top[0];
      issues.push({
        id: `${t}-${Date.now()}`,
        topic: t,
        title: lead.title,
        source: lead.source,
        pubDate: lead.pubDate,
        imageUrl: top.find(a => a.imageUrl)?.imageUrl || null,
        articleCount: top.length,
        importance,
        articles: top,
      });
    }));
    const order = { high: 0, medium: 1, low: 2 };
    issues.sort((a, b) => {
      const d = order[a.importance] - order[b.importance];
      return d !== 0 ? d : new Date(b.pubDate) - new Date(a.pubDate);
    });
    res.json(issues);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Cover Story — AI Magazine Edition editorial selection
app.post('/api/cover-story', async (req, res) => {
  const { issues } = req.body;
  if (!issues?.length) return res.json(null);
  const now = new Date();
  const today = now.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  const week = Math.ceil((now - new Date(now.getFullYear(), 0, 1)) / 604800000);
  const edition = `${now.getFullYear()} W${String(week).padStart(2,'0')}`;

  const makeFallback = (iss) => ({
    topic: iss.topic,
    magazineTitle: iss.topic.toUpperCase(),
    magazineSubtitle: `${iss.topic}의 최근 동향을 분석합니다`,
    editorNote: `이번 주 가장 주목해야 할 이슈는 ${iss.topic}입니다. 총 ${iss.articleCount}건의 기사가 이 주제를 다루고 있습니다.`,
    date: today,
    edition,
    imageUrl: iss.imageUrl,
    articleCount: iss.articleCount,
  });

  if (issues.length === 1) return res.json(makeFallback(issues[0]));

  try {
    const list = issues.slice(0, 6).map((iss, i) =>
      `${i + 1}. [${iss.topic}] ${iss.title} (기사 ${iss.articleCount}건, 중요도: ${iss.importance})`
    ).join('\n');
    const msg = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 450,
      system: '당신은 Bloomberg Businessweek 수준의 시사 매거진 편집장입니다. 극적이고 임팩트 있는 영문 제목을 만들고 에디터 노트를 작성합니다. JSON만 응답하세요.',
      messages: [{ role: 'user', content: `오늘 ${today} 이슈 목록:\n${list}\n\n가장 중요한 이슈를 선정하고 매거진 스타일로 작성하세요:\n{"topicIndex":0,"magazineTitle":"THE OIL WAR 같은 영문 매거진 제목 3~5단어","magazineSubtitle":"한국어 부제목 20자 이내","editorNote":"이 이슈가 왜 지금 중요한지 편집장 관점에서 3~4문장 한국어로 작성"}` }],
    });
    const data = JSON.parse(msg.content[0].text.match(/\{[\s\S]*\}/)?.[0] || '{}');
    const chosen = issues[data.topicIndex ?? 0] || issues[0];
    res.json({
      topic: chosen.topic,
      magazineTitle: data.magazineTitle || chosen.topic.toUpperCase(),
      magazineSubtitle: data.magazineSubtitle || `${chosen.topic} 집중 분석`,
      editorNote: data.editorNote || `이번 주 가장 주목해야 할 이슈는 ${chosen.topic}입니다.`,
      date: today,
      edition,
      imageUrl: chosen.imageUrl,
      articleCount: chosen.articleCount,
    });
  } catch {
    res.json(makeFallback(issues[0]));
  }
});

// Issue Analysis — Magazine Edition deep brief
app.post('/api/issue-analysis', async (req, res) => {
  const { topic, articles } = req.body;
  if (!topic || !articles?.length) return res.status(400).json({ error: 'required' });

  const snippets = articles.slice(0, 10).map((a, i) =>
    `[기사${i+1}] 제목: ${a.title}\n  출처: ${a.source} | 날짜: ${new Date(a.pubDate).toLocaleDateString('ko-KR')}\n  내용: ${(a.description || '').slice(0, 150)}`
  ).join('\n\n');

  const prompt = `당신은 뉴스 맥락 분석 전문가입니다.

분석 대상: "${topic}"

수집된 최근 기사:
${snippets}

## 규칙
- 기사에 없는 수치·날짜·인명·발언을 만들지 않는다.
- 불확실한 내용은 "~로 알려져 있습니다", "~것으로 보입니다"로 표현한다.
- summary: 3~5문장

## 반드시 다음 JSON만 반환 (코드블록 없이):

{
  "keyPoints": [
    "핵심 사실 1 — 한 줄 이하로 간결하게",
    "핵심 사실 2 — 기사에서 확인된 내용만",
    "핵심 사실 3 — 수치·날짜는 기사에 있을 때만"
  ],
  "conclusion": "이 이슈의 가장 중요한 변화를 한 문장으로. 20자 이내. 명사형 종결.",
  "whyNow": "왜 지금 읽어야 하는지 한 문장. 최근 발생한 변화 중심. 30자 이내.",
  "summary": "이 이슈의 배경·핵심·의미를 처음 접하는 독자에게 3~5문장으로 설명.",
  "timeline": [
    {
      "stage": "ORIGIN",
      "date": "YYYY.MM 또는 'YYYY년' 형식.",
      "title": "배경 (8자 이내)",
      "description": "현재 이슈 이해에 필요한 배경. 1~2문장.",
      "source_type": "ai_knowledge"
    },
    {
      "stage": "TRIGGER",
      "date": "기사에서 확인된 날짜. YYYY.MM.DD 형식.",
      "title": "직접 원인 (8자 이내)",
      "description": "기사에서 확인된 최근 직접 계기. 1~2문장.",
      "source_type": "article"
    },
    {
      "stage": "CURRENT",
      "date": "기사에서 확인된 가장 최근 날짜. YYYY.MM.DD 형식.",
      "title": "현재 상황 (8자 이내)",
      "description": "지금 이 순간 일어나고 있는 일. 기사 기반. 1~2문장.",
      "source_type": "article"
    },
    {
      "stage": "OUTLOOK",
      "date": "향후",
      "title": "앞으로 (8자 이내)",
      "description": "앞으로 주목할 변수. 단정 표현 금지. 1~2문장.",
      "source_type": "ai_knowledge"
    }
  ],
  "category": "세계 / 경제 / 금융·투자 / 산업·기업 / 정치 / 국방·안보 / 과학·기술 / 환경·에너지 / 사회 / 건강 / 문화·스포츠 / 재난 중 1개",
  "secondaryCategories": ["위 목록 중 0~3개. category와 중복 불가. 없으면 빈 배열."],
  "headline": "기사 내용 기반 헤드라인. 30자 이내. 키워드 그대로 반복 금지."
}`;

  try {
    const msg = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2000,
      system: '당신은 뉴스 맥락 분석 전문가입니다. 순수 JSON만 반환하세요. 마크다운 코드블록(\`\`\`) 없이.',
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = msg.content[0].text;
    // Strip possible markdown code fences
    const cleaned = raw.replace(/^```(?:json)?\s*/m, '').replace(/\s*```$/m, '').trim();
    const jsonStr = cleaned.match(/\{[\s\S]*\}/)?.[0] || '{}';

    let json;
    try {
      json = JSON.parse(jsonStr);
    } catch {
      json = { keyPoints: [], summary: raw.slice(0, 300), timeline: [], category: '', headline: '' };
    }

    if (!Array.isArray(json.keyPoints)) json.keyPoints = [];
    if (!json.summary) json.summary = '';
    if (!Array.isArray(json.timeline)) json.timeline = [];
    if (!json.category) json.category = '';
    if (!json.headline) json.headline = '';
    if (!Array.isArray(json.secondaryCategories)) json.secondaryCategories = [];

    res.json(json);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Context Chat — topic-scoped AI chat with structured response
app.post('/api/chat', async (req, res) => {
  const { topic, articles, currentSituation, summary, keyPoints, timeline, messages: history, userMessage } = req.body;
  if (!topic || !userMessage) return res.status(400).json({ error: 'required' });

  // Build full Magazine context
  const situationCtx = currentSituation?.text
    ? `【현재 상황 — 📰 기사 기반】\n${currentSituation.text}`
    : '';

  const timelineCtx = (timeline || []).length > 0
    ? (timeline).map(t =>
        `[${t.stage}] ${t.source_type === 'ai_knowledge' ? '🧠' : '📰'} ${t.title || ''}: ${t.description || ''}`
      ).join('\n')
    : '';

  const summaryCtx = summary
    ? `【AI 종합 요약】\n${summary}`
    : '';

  const keyPointsCtx = (keyPoints || []).length > 0
    ? `【핵심 사실 — 📰 기사 확인】\n${keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}`
    : '';

  const articleCtx = (articles || []).slice(0, 8).map((a, i) =>
    `[기사${i + 1}] ${a.title} (${a.source}, ${new Date(a.pubDate).toLocaleDateString('ko-KR')})` +
    (a.description ? `\n  ${a.description.slice(0, 150)}` : '')
  ).join('\n\n');

  const systemPrompt = `당신은 "${topic}" 이슈 전담 Context AI입니다.
아래 Topic Magazine 정보를 우선 참고하고, 부족한 맥락은 일반지식으로 보완합니다.

## 답변 구조 (이 순서를 지킨다):
**① 한 줄 결론** — 질문의 핵심을 1문장으로. 애매하게 시작하지 않는다.
**② 📰 기사 기반** — Magazine 기사에서 직접 확인한 사실만. 기사에 없으면 이 항목 생략.
**③ 🧠 AI 배경지식** — 기사에 없는 맥락·구조·역사 설명. 확정 사실처럼 쓰지 않는다.
**④ 앞으로 볼 변수** — 관찰 포인트 1~2개. 단정 표현("~할 것이다") 금지. 없으면 생략.
**⑤ 참고 기사** — 답변 근거가 된 기사 제목 (있을 때만)

## 환각 방지 규칙 (엄격 적용):
- 기사에 없는 날짜·수치·인명·발언·기관명을 만들지 않는다.
- 수치는 기사에서 직접 확인된 것만 사용. 없으면 생략.
- 불확실한 내용은 "~로 알려져 있습니다", "~것으로 판단됩니다"로 표현.
- 기사에서 확인 안 되면 "수집된 기사에서는 확인되지 않습니다"라고 말한다.
- 모르면 모른다고 말한다.

## 길이 제한:
- 각 항목: 2~4문장
- 전체 답변: 모바일 화면 한 페이지 이내
- 항목별로 불필요하면 생략 가능

## 범위 규칙:
- "${topic}"과 관련 없는 질문 → "현재 토픽(${topic})과 직접 관련이 없는 질문입니다. ${topic} 관점에서 보면..."으로 재해석 시도
- 재해석도 불가능하면 "이 토픽의 맥락에서 답변하기 어렵습니다"라고 안내

## Topic Magazine 정보:

${situationCtx}

${summaryCtx}

${keyPointsCtx}

== Catch-up Timeline ==
${timelineCtx || '(아직 분석 전)'}

== 관련 기사 (최근 7일) ==
${articleCtx || '(기사 없음)'}`;

  try {
    const msg = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [...(history || []).slice(-12), { role: 'user', content: userMessage }],
    });
    res.json({ response: msg.content[0].text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Top Stories — Daily Edition (KST 05:00 cron) ──────────────────────────
import cron from 'node-cron';
import fs from 'fs';
import path from 'path';

const CACHE_FILE = path.resolve('./top-stories-cache.json');

const CATEGORY_PEXELS_TS = {
  '국제·지정학': 'international summit world leaders diplomatic meeting aerial city',
  '경제·금융':   'stock exchange trading floor wall street financial district economy',
  '기술·AI':     'data center server room semiconductor chip artificial intelligence robot',
  '정치·사회':   'government capitol building parliament city aerial architecture',
  '보건·과학':   'pharmaceutical laboratory scientist microscope clinical research hospital',
  '산업·에너지': 'wind turbine solar farm oil refinery industrial energy infrastructure',
};

function loadTopStoriesFromFile() {
  try {
    const raw = fs.readFileSync(CACHE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch { return null; }
}

function saveTopStoriesToFile(data) {
  try { fs.writeFileSync(CACHE_FILE, JSON.stringify(data), 'utf8'); } catch {}
}

// ── 이미지 품질 점수 ──────────────────────────────────────────
function scorePexelsPhoto(p) {
  const w = p.width || 0;
  const h = p.height || 0;
  const ratio = h > 0 ? w / h : 0;
  let score = 0;
  // 해상도
  if (w >= 3000) score += 40;
  else if (w >= 1920) score += 30;
  else if (w >= 1280) score += 15;
  else score -= 30;
  // 가로 비율 (16:9~21:9 선호)
  if (ratio >= 1.6 && ratio <= 2.4) score += 30;
  else if (ratio >= 1.3 && ratio < 1.6) score += 15;
  else if (ratio > 2.4) score += 0;
  else score -= 40; // 세로형 제외
  return score;
}

// ── Claude Haiku로 후보 이미지 중 최적 1장 선택 ──────────────
async function aiPickBestPhoto(photos, context) {
  if (!process.env.ANTHROPIC_API_KEY || !photos.length) return null;
  try {
    const list = photos.map((p, i) =>
      `[${i + 1}] ${p.width}×${p.height} | alt: "${(p.alt || '').slice(0, 80)}"`
    ).join('\n');
    const msg = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 5,
      messages: [{ role: 'user', content: `Select the best editorial cover photo for this news topic: "${context}"\n\nCandidates:\n${list}\n\nPick the photo number with the highest editorial quality, landscape format, relevant to the topic. Avoid faces/selfies/food/animals/abstract. Reply with ONLY the number.` }],
    });
    const pick = parseInt((msg.content[0]?.text || '').trim(), 10);
    if (pick >= 1 && pick <= photos.length) return photos[pick - 1];
  } catch { /* fallback */ }
  return null;
}

// ── 고품질 Pexels 이미지 선택 (15장 후보 → 필터 → AI 픽) ──────
async function fetchBestPexelsImage(query, context = null) {
  if (!process.env.PEXELS_API_KEY) return null;
  try {
    const r = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=15&orientation=landscape`,
      { headers: { Authorization: process.env.PEXELS_API_KEY } }
    );
    const data = await r.json();
    const photos = (data.photos || []);

    // 1. 해상도·비율 필터 (1280px 이상, ratio >= 1.2)
    const filtered = photos
      .filter(p => p.width >= 1280 && (p.height > 0 ? p.width / p.height : 0) >= 1.2)
      .map(p => ({ ...p, _score: scorePexelsPhoto(p) }))
      .sort((a, b) => b._score - a._score);

    const candidates = filtered.length ? filtered : photos.filter(p => p.width > p.height);
    if (!candidates.length) return null;

    // 2. AI로 상위 5장 중 최적 선택
    const top = candidates.slice(0, 5);
    const aiPick = context ? await aiPickBestPhoto(top, context) : null;
    const best = aiPick || top[0];

    return best?.src?.large2x || best?.src?.large || best?.src?.medium || null;
  } catch { return null; }
}

// 하위 호환 래퍼
async function fetchPexelsImage(query, context = null) {
  return fetchBestPexelsImage(query, context);
}

async function generateTopStories() {
  console.log('[top-stories] Generating daily edition…');
  const queries = [
    'world geopolitics diplomacy war conflict',
    'economy markets recession inflation interest rate',
    'technology AI innovation breakthrough',
    'energy oil prices OPEC climate',
    'health medicine FDA biotech',
    'politics government election policy',
  ];

  const results = await Promise.allSettled(queries.map(q => fetchGoogleNews(q, 3)));
  const articles = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  const deduped = deduplicateArticles(articles).slice(0, 35);

  const snippets = deduped.map((a, i) =>
    `[${i+1}] ${a.title} | ${a.source} | ${new Date(a.pubDate).toLocaleDateString('ko-KR')}\n   ${(a.description||'').slice(0,130)}`
  ).join('\n\n');

  const prompt = `오늘 글로벌 뉴스입니다:

${snippets}

위 기사들을 분석해 오늘 반드시 알아야 할 Top 3 뉴스를 선정하고 완전한 브리핑을 작성하세요.

선정 기준:
1. 전 세계 정치·경제·시장·기술·산업에 큰 영향을 주는 뉴스
2. 기존 상황을 바꾸는 새로운 변화가 발생한 뉴스
3. 하루짜리가 아니라 앞으로도 이어질 이슈
4. 맥락·영향·향후 변수를 설명할 수 있는 뉴스
※ 단순 가십·연예·낚시성·사건사고는 제외 (사회적 파급력 큰 경우 예외)

규칙:
- 기사에 없는 수치·날짜·발언은 절대 만들지 않는다
- summary: 4~6문단, 읽기 쉬운 문체 (보고서 X, 신문 칼럼 O)
- whyItMatters: 이 뉴스가 왜 오늘 중요한지 한 문장으로 요약 (반드시 60자 이내)
- whatToWatch: 앞으로 확인해야 할 구체적 이벤트·지표·일정 4~6개
- pexelsQuery: 이미지 검색용 짧은 영어 키워드 (예: "stock market trading")

순수 JSON만 반환:
{"editorsNote":"오늘 Top 3 뉴스를 하나의 흐름으로 연결하는 AI 편집장 코멘트. 120~200자. 1~2문단. 각 뉴스를 서로 연결해 오늘의 큰 흐름과 의미를 설명. 단정적 의견 X, 객관적 맥락 O.","stories":[{"rank":1,"category":"국제·지정학|경제·금융|기술·AI|정치·사회|보건·과학|산업·에너지 중1","headline":"30자 이내 헤드라인","summary":"4~6문단. 문단구분 \\n\\n","whyItMatters":"60자 이내 한 문장 요약","whatToWatch":["이벤트1","이벤트2","이벤트3","이벤트4"],"pexelsQuery":"english image search keyword","articleIndices":[1,2,3]},{"rank":2,...},{"rank":3,...}]}`;

  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 5000,
    system: '당신은 Bloomberg·Reuters 수준의 글로벌 뉴스 편집장입니다. 순수 JSON만 반환하세요.',
    messages: [{ role: 'user', content: prompt }],
  });

  const raw = msg.content[0].text.replace(/^```(?:json)?\s*/m, '').replace(/\s*```$/m, '').trim();
  const parsed = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] || '{}');

  const ts = Date.now();
  const stories = await Promise.all(
    (parsed.stories || []).slice(0, 3).map(async (s, i) => {
      const relatedArts = (s.articleIndices || [])
        .map(idx => deduped[idx - 1]).filter(Boolean).slice(0, 3);

      const catKey = Object.keys(CATEGORY_PEXELS_TS).find(k => (s.category || '').startsWith(k.split('·')[0]));
      const pexelsQuery = s.pexelsQuery || (catKey ? CATEGORY_PEXELS_TS[catKey] : 'global news editorial landscape');
      const imageUrl = await fetchBestPexelsImage(pexelsQuery, s.headline || pexelsQuery);

      return {
        id: `ts-${ts}-${i}`,
        rank: s.rank || i + 1,
        category: s.category || '',
        headline: s.headline || '',
        summary: s.summary || '',
        whyItMatters: s.whyItMatters || '',
        whatToWatch: s.whatToWatch || [],
        articles: relatedArts,
        imageUrl,
        generatedAt: ts,
      };
    })
  );

  const payload = { generatedAt: ts, stories, editorsNote: parsed.editorsNote || '' };
  saveTopStoriesToFile(payload);
  topStoriesDaily = payload;
  console.log(`[top-stories] Done — ${stories.length} stories generated`);
  return payload;
}

// 메모리 캐시 (파일 fallback)
let topStoriesDaily = loadTopStoriesFromFile();

// GET — 즉시 반환 (캐시 or 최초 생성)
app.get('/api/top-stories', async (req, res) => {
  if (topStoriesDaily?.stories?.length) {
    return res.json({ stories: topStoriesDaily.stories, editorsNote: topStoriesDaily.editorsNote || '' });
  }
  // 캐시 없으면 최초 1회 생성 후 반환
  try {
    const payload = await generateTopStories();
    res.json({ stories: payload.stories, editorsNote: payload.editorsNote || '' });
  } catch (err) {
    console.error('[top-stories]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── Brief 자동 추적 업데이트 ────────────────────────────────────────────────
app.post('/api/brief-update', async (req, res) => {
  const { keyword, seenUrls = [], existingBrief = {} } = req.body;
  if (!keyword?.keywords?.length) return res.status(400).json({ error: 'keyword required' });

  try {
    const query = keyword.keywords.join('&');
    const { data: issues } = await (async () => {
      // reuse fetchGoogleNews directly
      const allArticles = [];
      for (const kw of keyword.keywords) {
        const arts = await fetchGoogleNews(kw, keyword.dateRange || 30);
        allArticles.push(...arts);
      }
      return { data: [{ articles: deduplicateArticles(allArticles) }] };
    })();

    const allArticles = issues[0]?.articles || [];
    const seenSet = new Set(seenUrls);
    const newArticles = allArticles.filter(a => a.link && !seenSet.has(a.link)).slice(0, 10);

    if (!newArticles.length) {
      return res.json({ noUpdate: true });
    }

    // AI 분석 — 새 기사만
    const { data: analysis } = await (async () => {
      const msg = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1500,
        system: '당신은 뉴스 분석 AI입니다. 기사에 없는 내용은 절대 만들지 마세요. 순수 JSON만 반환하세요.',
        messages: [{
          role: 'user',
          content: `키워드: ${keyword.label || keyword.keywords.join(', ')}

새로 발견된 기사 ${newArticles.length}건:
${newArticles.map((a, i) => `[${i+1}] ${a.title} | ${a.source}\n${(a.description||'').slice(0,120)}`).join('\n\n')}

기존 요약: ${(existingBrief.summary||'').slice(0,300)}

위 새 기사를 반영하여 기존 브리핑을 업데이트하세요.
순수 JSON만 반환:
{"summary":"업데이트된 전체 요약 (기존 내용 + 새 내용 통합)","keyPoints":["포인트1","포인트2","포인트3"],"conclusion":"20자 이내 결론","whyNow":"30자 이내 현재 이슈"}`,
        }],
      });
      const raw = msg.content[0].text.replace(/^```(?:json)?\s*/m,'').replace(/\s*```$/m,'').trim();
      return { data: JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] || '{}') };
    })();

    res.json({
      noUpdate: false,
      newArticleCount: newArticles.length,
      newArticles,
      summary: analysis.summary || existingBrief.summary || '',
      keyPoints: analysis.keyPoints || existingBrief.keyPoints || [],
      conclusion: analysis.conclusion || existingBrief.conclusion || '',
      whyNow: analysis.whyNow || existingBrief.whyNow || '',
    });
  } catch (err) {
    console.error('[brief-update]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 수동 갱신 (관리자용 / 긴급 속보)
app.post('/api/top-stories/refresh', async (req, res) => {
  try {
    const stories = await generateTopStories();
    res.json({ ok: true, count: stories.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 매일 KST 05:00 = UTC 20:00 자동 생성
cron.schedule('0 20 * * *', () => {
  generateTopStories().catch(e => console.error('[top-stories cron]', e.message));
}, { timezone: 'UTC' });

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`NewsRadar API server running on port ${PORT}`);
  // 캐시가 없거나 24시간 이상 지났으면 서버 시작 시 생성
  const age = topStoriesDaily ? Date.now() - topStoriesDaily.generatedAt : Infinity;
  if (age > 24 * 60 * 60 * 1000) {
    generateTopStories().catch(e => console.error('[top-stories init]', e.message));
  }
});
