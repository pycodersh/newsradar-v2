import { Bookmark } from 'lucide-react';
import NewsCard from './NewsCard';

export default function BookmarkFeed({ bookmarks, onBookmark, isBookmarked }) {
  if (bookmarks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-[#334155]">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <Bookmark size={20} className="text-[#475569]" />
        </div>
        <p className="text-sm">저장된 기사가 없습니다</p>
        <p className="text-xs text-[#2d3748] mt-1">기사 카드의 북마크 아이콘을 눌러 저장하세요</p>
      </div>
    );
  }

  return (
    <div className="flex-1">
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-[#475569]">
          <span className="text-white font-medium">{bookmarks.length}</span>개 저장됨
        </p>
      </div>
      <div className="space-y-3">
        {bookmarks.map((item, i) => (
          <NewsCard key={item.link} item={item} index={i}
            bookmarked={isBookmarked?.(item.link)}
            onBookmark={onBookmark} />
        ))}
      </div>
    </div>
  );
}
