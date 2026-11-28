import { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MapPin, MessageSquareHeart } from 'lucide-react';
import type { AvailabilityListing } from '../types';

interface ListingCardProps {
  listing: AvailabilityListing;
  onChatAdmin: (listing: AvailabilityListing) => void;
}

export function ListingCard({ listing, onChatAdmin }: ListingCardProps) {
  const gallery = [listing.imageUrl, ...(listing.additionalImages || [])].filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);

  const postedDate = listing.createdAt?.toDate
    ? listing.createdAt.toDate().toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Recently posted';

  const statusLabel =
    listing.status === 'available'
      ? 'Available Now'
      : listing.status === 'busy'
        ? 'Limited Availability'
        : listing.status;

  const statusColor =
    listing.status === 'available' ? 'text-emerald-400' : 'text-amber-400';

  return (
    <article className="bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
      <div>
        {/* Image Frame */}
        <div className="relative aspect-[4/3] bg-[#100D16] overflow-hidden">
          {gallery[activeIndex] ? (
            <img
              src={gallery[activeIndex]}
              alt={`${listing.displayName} — ${listing.city}, ${listing.country}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1D1728] to-[#100D16] text-[#B9B0C5] text-sm">
              No image provided
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#100D16]/95 via-[#100D16]/45 to-transparent pointer-events-none" />

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length)
                }
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setActiveIndex((prev) => (prev + 1) % gallery.length)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 right-3 text-[11px] font-mono text-white/90 bg-black/55 px-2 py-0.5 rounded tabular-nums">
                {activeIndex + 1}/{gallery.length}
              </div>
            </>
          )}

          <div className="absolute bottom-3 left-3.5 right-14">
            <h3 className="text-lg font-bold font-display text-white truncate">
              {listing.displayName}, {listing.age}
            </h3>
            <p className="text-xs text-[#B9B0C5] truncate">{listing.title}</p>
          </div>
        </div>

        {/* Details */}
        <div className="p-5 space-y-3">
          {/* Unboxed clean metadata row (zero-pill) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#B9B0C5]">
            <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{listing.gender}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-white/90">
              <MapPin className="w-3.5 h-3.5 text-[#FF3D8D] shrink-0" />
              {listing.city}, {listing.region}, {listing.country}
            </span>
          </div>

          <p className="text-sm text-[#B9B0C5] leading-relaxed line-clamp-3">
            {listing.description}
          </p>

          {listing.contactType && (
            <p className="text-xs text-white/80 bg-[#100D16] border border-white/10 rounded-xl px-3 py-2">
              {listing.contactType}
            </p>
          )}

          <div className="pt-0.5 flex items-center justify-between text-xs text-[#B9B0C5]/80">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#852DFF]" />
              Posted {postedDate}
            </span>
            <span className="text-[11px] text-[#B9B0C5]">18+ Consent Verified</span>
          </div>
        </div>
      </div>

      {/* Prominent CHAT WITH ADMIN CTA */}
      <div className="px-5 pb-5 pt-2 border-t border-white/10 space-y-2">
        <button
          type="button"
          onClick={() => onChatAdmin(listing)}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] hover:opacity-95 text-white text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.99] min-h-[46px]"
        >
          <MessageSquareHeart className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">CHAT WITH ADMIN</span>
        </button>
        <p className="text-[11px] text-center text-[#B9B0C5] leading-snug">
          Private inquiry sent directly to the website administrator. No sign-up required.
        </p>
      </div>
    </article>
  );
}
