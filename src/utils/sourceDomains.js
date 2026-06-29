// 언론사명 → 도메인 매핑
const DOMAIN_MAP = {
  // 국제
  'CNN': 'cnn.com',
  'BBC': 'bbc.com',
  'BBC News': 'bbc.com',
  'Reuters': 'reuters.com',
  'Bloomberg': 'bloomberg.com',
  'The New York Times': 'nytimes.com',
  'NYT': 'nytimes.com',
  'The Wall Street Journal': 'wsj.com',
  'WSJ': 'wsj.com',
  'The Washington Post': 'washingtonpost.com',
  'AP': 'apnews.com',
  'AP News': 'apnews.com',
  'Forbes': 'forbes.com',
  'TechCrunch': 'techcrunch.com',
  'The Guardian': 'theguardian.com',
  'Financial Times': 'ft.com',
  'CNBC': 'cnbc.com',
  'The Verge': 'theverge.com',
  'Wired': 'wired.com',
  'Time': 'time.com',
  'Newsweek': 'newsweek.com',
  'Al Jazeera': 'aljazeera.com',
  'Al Jazeera English': 'aljazeera.com',
  'Fox News': 'foxnews.com',
  'NBC News': 'nbcnews.com',
  'ABC News': 'abcnews.go.com',
  'Sky News': 'news.sky.com',
  'Politico': 'politico.com',
  'Business Insider': 'businessinsider.com',
  'Axios': 'axios.com',
  'The Economist': 'economist.com',
  'Nature': 'nature.com',
  'Science': 'science.org',

  // 한국
  '조선일보': 'chosun.com',
  '중앙일보': 'joongang.co.kr',
  '동아일보': 'donga.com',
  '한겨레': 'hani.co.kr',
  '경향신문': 'khan.co.kr',
  '연합뉴스': 'yna.co.kr',
  'YTN': 'ytn.co.kr',
  'MBC 뉴스': 'mbc.co.kr',
  'MBC뉴스': 'mbc.co.kr',
  'KBS 뉴스': 'kbs.co.kr',
  'KBS뉴스': 'kbs.co.kr',
  'SBS 뉴스': 'sbs.co.kr',
  'SBS뉴스': 'sbs.co.kr',
  'JTBC': 'jtbc.co.kr',
  'JTBC 뉴스': 'jtbc.co.kr',
  'TV조선': 'tvchosun.com',
  'MBN': 'mbn.co.kr',
  '매일경제': 'mk.co.kr',
  '한국경제': 'hankyung.com',
  '서울경제': 'sedaily.com',
  '파이낸셜뉴스': 'fnnews.com',
  '머니투데이': 'mt.co.kr',
  '이데일리': 'edaily.co.kr',
  '헤럴드경제': 'heraldcorp.com',
  '뉴시스': 'newsis.com',
  '뉴스1': 'news1.kr',
  '아시아경제': 'asiae.co.kr',
  '서울뉴스통신': 'seoulwire.com',
  '글로벌이코노믹': 'g-enews.com',
  '문화일보': 'munhwa.com',
  '국민일보': 'kmib.co.kr',
  '세계일보': 'segye.com',
  '한국일보': 'hankookilbo.com',
  '인베스트조선': 'investchosun.com',
  '비즈니스워치': 'bizwatch.co.kr',
  '데일리안': 'dailian.co.kr',
  '노컷뉴스': 'nocutnews.co.kr',
  '오마이뉴스': 'ohmynews.com',
  '프레시안': 'pressian.com',
  '연합뉴스TV': 'yonhapnewstv.co.kr',
  'Chosunbiz': 'chosunbiz.com',
  '조선비즈': 'chosunbiz.com',
  '팍스넷뉴스': 'paxnetnews.com',
  '판포인트뉴스': 'panpointnews.com',
  '경가일보': 'kyeonggi.com',
  '경기일보': 'kyeonggi.com',
  'v.daum.net': 'daum.net',
};

/**
 * 언론사명으로 favicon URL 반환
 * sz=32: 32×32 픽셀
 */
export function getFaviconUrl(source) {
  if (!source) return null;

  // 정확히 매핑된 도메인
  const domain = DOMAIN_MAP[source];
  if (domain) return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;

  // 부분 매핑 (예: "MBC 뉴스 - ..."처럼 앞부분만 포함되는 경우)
  const key = Object.keys(DOMAIN_MAP).find(k => source.includes(k) || k.includes(source));
  if (key) return `https://www.google.com/s2/favicons?domain=${DOMAIN_MAP[key]}&sz=32`;

  return null;
}
