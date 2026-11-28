import { useState } from 'react';
import { Image as ImageIcon, MessageCircleHeart, Search, X } from 'lucide-react';
import { PictureCard } from '../components/PictureCard';
import type { PicturePost } from '../types';

interface PicturesPageProps {
  posts: PicturePost[];
  onChatMePost: (post: PicturePost) => void;
  onContactAdminGeneral: () => void;
}

export function PicturesPage({
  posts,
  onChatMePost,
  onContactAdminGeneral,
}: PicturesPageProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [previewPost, setPreviewPost] = useState<PicturePost | null>(null);

  const publishedPosts = posts.filter((p) => p.status !== 'unpublished');

  const categories = [
    'All',
    ...Array.from(new Set(publishedPosts.map((p) => p.category || 'Featured').filter(Boolean))).sort(),
  ];
  const countries = Array.from(
    new Set(publishedPosts.map((p) => p.country).filter(Boolean))
  ).sort();

  const filteredPosts = publishedPosts.filter((post) => {
    if (selectedCategory !== 'All' && (post.category || 'Featured') !== selectedCategory) {
      return false;
    }
    if (selectedCountry && post.country !== selectedCountry) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${post.title || ''} ${post.caption || ''} ${post.country || ''} ${post.region || ''} ${post.city || ''} ${post.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('All');
    setSelectedCountry('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-semibold text-[#FF3D8D] tracking-wide">
            PUBLIC PICTURE GALLERY
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-white mt-1">
            Pictures &amp; Visual Connections
          </h1>
          <p className="text-sm text-[#B9B0C5] mt-1">
            Browse all published pictures without signing in. Click <span className="text-white font-semibold">CHAT ME</span> underneath any picture to message the administrator privately about that photo.
          </p>
        </div>

        <button
          type="button"
          onClick={onContactAdminGeneral}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2"
        >
          <MessageCircleHeart className="w-4 h-4" />
          <span>CHAT WITH ADMIN</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-[#B9B0C5] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search picture title, description, or location..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/50 focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          <select
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
          >
            <option value="">All Locations / Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#FF3D8D] text-white'
                    : 'bg-[#100D16] text-[#B9B0C5] hover:text-white border border-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#B9B0C5]">
            <span className="font-mono tabular-nums">{filteredPosts.length} pictures</span>
            {(search || selectedCategory !== 'All' || selectedCountry) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[#FF3D8D] hover:underline"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-12 text-center space-y-3">
          <ImageIcon className="w-8 h-8 text-[#FF3D8D] mx-auto" />
          <h2 className="text-lg font-bold font-display text-white">No matching pictures published</h2>
          <p className="text-sm text-[#B9B0C5] max-w-md mx-auto">
            {publishedPosts.length === 0
              ? 'Published pictures uploaded by the administrator will appear here automatically.'
              : 'Try clearing or adjusting your category or location filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => (
            <PictureCard
              key={post.postId}
              post={post}
              onChatMe={onChatMePost}
              onPreview={setPreviewPost}
            />
          ))}
        </div>
      )}

      {/* Lightbox Preview */}
      {previewPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {previewPost.title || previewPost.userName}
                </p>
                <p className="text-xs text-[#B9B0C5] truncate">
                  {[previewPost.city, previewPost.region, previewPost.country]
                    .filter(Boolean)
                    .join(', ') || 'Worldwide'}{' '}
                  · {previewPost.category || 'Featured'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPost(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl text-[#B9B0C5] hover:text-white hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#100D16] flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={previewPost.imageUrl}
                alt={previewPost.title || previewPost.caption}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-[#B9B0C5]">{previewPost.caption}</p>
              <button
                type="button"
                onClick={() => {
                  const target = previewPost;
                  setPreviewPost(null);
                  onChatMePost(target);
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <MessageCircleHeart className="w-4 h-4" />
                <span>CHAT ME</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
