import { ArrowRight, Globe, Image as ImageIcon, Megaphone, MessageSquareHeart, ShieldCheck } from 'lucide-react';
import { ListingCard } from '../components/ListingCard';
import { PictureCard } from '../components/PictureCard';
import type {
  Announcement,
  AppView,
  AvailabilityListing,
  PicturePost,
} from '../types';

interface HomePageProps {
  listings: AvailabilityListing[];
  posts: PicturePost[];
  announcements: Announcement[];
  onNavigate: (view: AppView) => void;
  onChatMePost: (post: PicturePost) => void;
  onChatAdminListing: (listing: AvailabilityListing) => void;
  onContactAdminGeneral: () => void;
  onSelectRegion: (country: string) => void;
}

export function HomePage({
  listings,
  posts,
  announcements,
  onNavigate,
  onChatMePost,
  onChatAdminListing,
  onContactAdminGeneral,
  onSelectRegion,
}: HomePageProps) {
  const activeListings = listings.filter(
    (l) => l.status === 'available' || l.status === 'busy'
  );
  const featuredListings = activeListings.slice(0, 6);
  const publishedPosts = posts.filter((p) => p.status !== 'unpublished');
  const latestPosts = publishedPosts.slice(0, 6);
  const publishedAnnouncements = announcements
    .filter((a) => a.status === 'published')
    .slice(0, 3);

  // Derive Popular Regions strictly from real published posts and listings
  const regionMap = new Map<string, { country: string; count: number }>();
  for (const p of publishedPosts) {
    if (!p.country) continue;
    const prev = regionMap.get(p.country) || { country: p.country, count: 0 };
    prev.count += 1;
    regionMap.set(p.country, prev);
  }
  for (const l of activeListings) {
    if (!l.country) continue;
    const prev = regionMap.get(l.country) || { country: l.country, count: 0 };
    prev.count += 1;
    regionMap.set(l.country, prev);
  }
  const popularRegions = Array.from(regionMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_global_lounge_1795820641253.jpg"
            alt="International rooftop social lounge"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#100D16] via-[#100D16]/85 to-[#100D16]/60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#100D16] via-transparent to-[#100D16]/50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs sm:text-sm font-medium text-[#FF3D8D] tracking-wide">
              WORLD HOOK-UP &amp; FUN CHAT · Meet People. Make Friends. Connect Worldwide.
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl tracking-tight text-white leading-[1.08] text-balance">
              MEET PEOPLE. MAKE CONNECTIONS. HAVE FUN!
            </h1>
            <p className="text-base sm:text-lg text-[#B9B0C5] leading-relaxed max-w-2xl">
              Explore our public picture gallery and consenting adult connections (18+) around the world. Click <span className="text-white font-semibold">CHAT ME</span> on any picture to message our administrator privately without signing up.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('pictures')}
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-bold hover:opacity-95 transition-opacity inline-flex items-center gap-2 min-h-[46px]"
              >
                <span>Explore Picture Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('available')}
                className="px-6 py-3.5 rounded-xl bg-[#1D1728] hover:bg-[#271F36] border border-white/15 text-white text-sm font-semibold transition-colors min-h-[46px]"
              >
                Available People
              </button>
              <button
                type="button"
                onClick={onContactAdminGeneral}
                className="px-5 py-3.5 rounded-xl bg-[#FF3D8D]/15 hover:bg-[#FF3D8D]/25 border border-[#FF3D8D]/40 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors min-h-[46px]"
              >
                <MessageSquareHeart className="w-4 h-4 text-[#FF3D8D]" />
                <span>Chat With Admin</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        {/* 1. Public Picture Gallery with CHAT ME under every picture */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
                Public Picture Gallery
              </h2>
              <p className="text-sm text-[#B9B0C5] mt-1">
                Browse pictures worldwide without signing in. Click CHAT ME underneath any picture to start a private conversation about it.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pictures')}
              className="text-sm font-semibold text-[#FF3D8D] hover:underline inline-flex items-center gap-1"
            >
              <span>View all pictures</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {latestPosts.length === 0 ? (
            <EmptySectionCard
              icon={ImageIcon}
              title="No gallery pictures published yet"
              description="Pictures published by the administrator will appear here automatically with a CHAT ME button."
              actionLabel="Open Picture Gallery"
              onAction={() => onNavigate('pictures')}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {latestPosts.map((post) => (
                <PictureCard
                  key={post.postId}
                  post={post}
                  onChatMe={onChatMePost}
                />
              ))}
            </div>
          )}
        </section>

        {/* 2. Available People Worldwide */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
                Available People Worldwide
              </h2>
              <p className="text-sm text-[#B9B0C5] mt-1">
                Consenting adult profiles (18+). Click CHAT WITH ADMIN on any card to inquire privately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('available')}
              className="text-sm font-semibold text-[#FF3D8D] hover:underline inline-flex items-center gap-1"
            >
              <span>Filter by Country &amp; City</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {featuredListings.length === 0 ? (
            <EmptySectionCard
              icon={Globe}
              title="No published profiles available right now"
              description="Published consenting adult profiles (18+) will appear here automatically as soon as they are activated."
              actionLabel="Message Administrator"
              onAction={onContactAdminGeneral}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredListings.map((listing) => (
                <ListingCard
                  key={listing.listingId}
                  listing={listing}
                  onChatAdmin={onChatAdminListing}
                />
              ))}
            </div>
          )}
        </section>

        {/* 3. Popular Regions & Announcements + Contact Admin */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-6 bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between">
            <div className="relative h-40">
              <img
                src="/src/assets/images/brand_world_connections_1795820641417.jpg"
                alt="Global connection routes"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1D1728] via-[#1D1728]/40 to-transparent" />
              <div className="absolute bottom-3 left-6">
                <h2 className="text-xl font-bold font-display text-white">Popular Regions</h2>
                <p className="text-xs text-[#B9B0C5]">
                  Countries with published pictures &amp; available profiles
                </p>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              {popularRegions.length === 0 ? (
                <p className="text-sm text-[#B9B0C5]">
                  Active countries will appear here automatically as pictures and profiles are published.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {popularRegions.map((reg) => (
                    <button
                      key={reg.country}
                      type="button"
                      onClick={() => onSelectRegion(reg.country)}
                      className="p-3.5 rounded-xl bg-[#100D16] hover:bg-[#171222] border border-white/10 text-left transition-colors flex items-center justify-between"
                    >
                      <span className="text-sm font-semibold text-white truncate">
                        {reg.country}
                      </span>
                      <span className="text-xs font-mono text-[#B9B0C5] tabular-nums shrink-0 ml-2">
                        {reg.count} {reg.count === 1 ? 'post' : 'posts'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onNavigate('available')}
                className="w-full py-3 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-white text-sm font-semibold transition-colors"
              >
                Search by Country &amp; Region
              </button>
            </div>
          </section>

          <section className="lg:col-span-6 flex flex-col gap-6">
            <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-6 space-y-4 flex-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold font-display text-white">Latest Announcements</h2>
                <Megaphone className="w-5 h-5 text-[#852DFF]" />
              </div>
              {publishedAnnouncements.length === 0 ? (
                <p className="text-sm text-[#B9B0C5]">
                  No platform announcements posted yet. Updates from the administrator will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {publishedAnnouncements.map((item) => (
                    <article
                      key={item.announcementId}
                      className="p-4 rounded-xl bg-[#100D16] border border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold font-display text-white">{item.title}</h3>
                        <span className="text-[11px] font-mono text-[#B9B0C5] tabular-nums">
                          {item.createdAt?.toDate
                            ? item.createdAt.toDate().toLocaleDateString()
                            : ''}
                        </span>
                      </div>
                      <p className="text-sm text-[#B9B0C5] leading-relaxed whitespace-pre-wrap">
                        {item.message}
                      </p>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="mt-2 rounded-xl max-h-44 w-full object-cover border border-white/10"
                        />
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FF3D8D]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Direct Private Support</span>
                </div>
                <h2 className="text-lg font-bold font-display text-white">
                  Contact Website Administrator
                </h2>
                <p className="text-xs text-[#B9B0C5] leading-relaxed max-w-md">
                  Ask about any picture or published profile privately with zero sign-up required.
                </p>
              </div>
              <button
                type="button"
                onClick={onContactAdminGeneral}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-bold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                CHAT WITH ADMIN
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function EmptySectionCard({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: typeof Globe;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-8 text-center space-y-3">
      <div className="w-11 h-11 rounded-xl bg-[#100D16] border border-white/10 flex items-center justify-center mx-auto">
        <Icon className="w-5 h-5 text-[#FF3D8D]" />
      </div>
      <h3 className="text-base font-bold font-display text-white">{title}</h3>
      <p className="text-sm text-[#B9B0C5] max-w-md mx-auto">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-sm font-semibold text-white transition-colors"
      >
        {actionLabel}
      </button>
    </div>
  );
}
