import { RefreshCw } from 'lucide-react';
import NewsCard from './NewsCard';

export default function NewsFeed({ news, loading, error, topics, activeFilter, onRefresh, onBookmark, isBookmarked }) {
  const filtered = activeFilter === '전체' ? news : news.filter(n => n.query === activeFilter);

  return (
    <div className="flex-1">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-[#475569]">
          {filtered.length > 0 && <span><span className="text-white font-medium">{filtered.length}</span>개 기사</span>}
        </p>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 glass glass-hover text-xs text-[#64748B] hover:text-white rounded-full px-3 py-1.5 cursor-pointer transition-all disabled:opacity-40"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          새로고침
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="glass border border-red-500/20 rounded-2xl p-4 mb-4 text-sm text-red-400">
          뉴스를 가져오지 못했습니다: {error}
        </div>
      )}

      {/* Skeleton */}
      {loading && news.length === 0 && (
        <div className="space-y-3">
          {[1,2,3,4,5].map(i => (
            <div key={i} className="glass rounded-2xl p-5 space-y-3">
              <div className="flex gap-2">
                <div className="skeleton h-4 w-16 rounded-full" />
                <div className="skeleton h-4 w-20 rounded-full" />
              </div>
              <div className="skeleton h-5 w-full" />
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-7 w-20 rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && topics.length === 0 && (
        <div className="flex flex-col items-center justify-center py-32 text-[#334155]">
          <div className="w-12 h-12 rounded-2xl glass flex items-center justify-center mb-4">
            <RefreshCw size={20} className="text-[#475569]" />
          </div>
          <p className="text-sm">위에서 관심 주제를 추가해보세요</p>
        </div>
      )}

      {!loading && topics.length > 0 && filtered.length === 0 && news.length > 0 && (
        <div className="text-center py-20 text-[#475569] text-sm">
          이 주제의 기사가 없습니다
        </div>
      )}

      {/* Feed */}
      <div className="space-y-3">
        {filtered.map((item, i) => (
          <NewsCard key={item.id || item.link} item={item} index={i}
            bookmarked={isBookmarked?.(item.link)}
            onBookmark={onBookmark} />
        ))}
      </div>

      {filtered.length > 0 && (
        <p className="text-center text-xs text-[#2D3748] mt-8 mb-4">
          5분마다 자동 갱신
        </p>
      )}
    </div>
  );
}
