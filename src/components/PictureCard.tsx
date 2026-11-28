import { Calendar, MapPin, MessageCircleHeart } from 'lucide-react';
import type { PicturePost } from '../types';

interface PictureCardProps {
  post: PicturePost;
  onChatMe: (post: PicturePost) => void;
  onPreview?: (post: PicturePost) => void;
}

export function PictureCard({ post, onChatMe, onPreview }: PictureCardProps) {
  const postedDate = post.createdAt?.toDate
    ? post.createdAt.toDate().toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Recently posted';

  const locationText = [post.city, post.region, post.country].filter(Boolean).join(', ') || 'Worldwide';

  return (
    <article className="bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
      <div>
        <button
          type="button"
          onClick={() => (onPreview ? onPreview(post) : onChatMe(post))}
          className="relative block w-full aspect-[4/3] bg-[#100D16] overflow-hidden text-left focus:outline-none group"
        >
          <img
            src={post.imageUrl}
            alt={post.title || post.caption || 'Gallery picture'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#100D16]/90 via-[#100D16]/35 to-transparent pointer-events-none" />
          <div className="absolute bottom-3 left-3.5 right-3.5">
            <h3 className="text-base sm:text-lg font-bold font-display text-white truncate">
              {post.title || post.userName}
            </h3>
          </div>
        </button>

        <div className="p-4 sm:p-5 space-y-2.5">
          {/* Unboxed metadata line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#B9B0C5]">
            <span className="font-semibold text-[#FF3D8D]">{post.category || 'Featured'}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-white/90">
              <MapPin className="w-3.5 h-3.5 text-[#FF3D8D] shrink-0" />
              {locationText}
            </span>
          </div>

          {post.caption ? (
            <p className="text-sm text-[#B9B0C5] leading-relaxed line-clamp-3">{post.caption}</p>
          ) : null}

          <div className="pt-0.5 flex items-center justify-between text-xs text-[#B9B0C5]/80">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#852DFF]" />
              {postedDate}
            </span>
          </div>
        </div>
      </div>

      {/* Prominent CHAT ME button underneath */}
      <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={() => onChatMe(post)}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] hover:opacity-95 text-white text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.99] min-h-[44px]"
        >
          <MessageCircleHeart className="w-4 h-4 shrink-0" />
          <span>CHAT ME</span>
        </button>
      </div>
    </article>
  );
}
