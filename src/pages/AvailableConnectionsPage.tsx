import { useEffect, useState } from 'react';
import { Globe, Search, X } from 'lucide-react';
import { ListingCard } from '../components/ListingCard';
import { ALL_COUNTRIES, getCitiesForRegion, getRegionsForCountry } from '../data/locations';
import type { AvailabilityListing } from '../types';

interface AvailableConnectionsPageProps {
  listings: AvailabilityListing[];
  initialCountry?: string;
  onChatAdmin: (listing: AvailabilityListing) => void;
}

export function AvailableConnectionsPage({
  listings,
  initialCountry = '',
  onChatAdmin,
}: AvailableConnectionsPageProps) {
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState(initialCountry);
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'busy'>('all');

  useEffect(() => {
    if (initialCountry) {
      setCountry(initialCountry);
      setRegion('');
      setCity('');
    }
  }, [initialCountry]);

  // Only published active listings appear publicly (expired/suspended are hidden)
  const activeListings = listings.filter(
    (l) => l.status === 'available' || l.status === 'busy'
  );

  const countryOptions = Array.from(
    new Set([...ALL_COUNTRIES, ...activeListings.map((l) => l.country).filter(Boolean)])
  ).sort();

  const regionOptions = country
    ? Array.from(
        new Set([
          ...getRegionsForCountry(country),
          ...activeListings.filter((l) => l.country === country).map((l) => l.region),
        ])
      ).sort()
    : [];

  const cityOptions =
    country && region
      ? Array.from(
          new Set([
            ...getCitiesForRegion(country, region),
            ...activeListings
              .filter((l) => l.country === country && l.region === region)
              .map((l) => l.city),
          ])
        ).sort()
      : [];

  const filtered = activeListings.filter((item) => {
    if (country && item.country !== country) return false;
    if (region && item.region !== region) return false;
    if (city && item.city !== city) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${item.title} ${item.displayName} ${item.country} ${item.region} ${item.city} ${item.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const resetFilters = () => {
    setSearch('');
    setCountry('');
    setRegion('');
    setCity('');
    setStatusFilter('all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-8">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-semibold text-[#FF3D8D] tracking-wide">
          PUBLIC ADULT DIRECTORY (18+)
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-white">
          AVAILABLE PEOPLE WORLDWIDE
        </h1>
        <p className="text-sm text-[#B9B0C5] max-w-2xl">
          Browse published consenting adult profiles by country, state or region, and city. Click <span className="text-white font-semibold">CHAT WITH ADMIN</span> on any profile card to message our administrator privately without signing up.
        </p>
      </div>

      {/* Country, Region, City & Status Filter Bar */}
      <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#B9B0C5] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, keywords..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/50 focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setRegion('');
              setCity('');
            }}
            className="px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
          >
            <option value="">All Countries</option>
            {countryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={region}
            disabled={!country}
            onChange={(e) => {
              setRegion(e.target.value);
              setCity('');
            }}
            className="px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D] disabled:opacity-50"
          >
            <option value="">All States / Regions</option>
            {regionOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            value={city}
            disabled={!region}
            onChange={(e) => setCity(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D] disabled:opacity-50"
          >
            <option value="">All Cities</option>
            {cityOptions.map((ct) => (
              <option key={ct} value={ct}>
                {ct}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#100D16] border border-white/10">
            {(['all', 'available', 'busy'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-[#FF3D8D] text-white'
                    : 'text-[#B9B0C5] hover:text-white'
                }`}
              >
                {st === 'all' ? 'All Active' : st === 'available' ? 'Available Now' : 'Limited'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#B9B0C5]">
            <span className="font-mono tabular-nums">{filtered.length} matching profiles</span>
            {(search || country || region || city || statusFilter !== 'all') && (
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

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <Globe className="w-8 h-8 text-[#FF3D8D] mx-auto" />
          <h2 className="text-lg font-bold font-display text-white">
            No matching published profiles
          </h2>
          <p className="text-sm text-[#B9B0C5] max-w-md mx-auto">
            {activeListings.length === 0
              ? 'No profiles have been published yet. Once published by the administrator, they will appear here automatically.'
              : 'Try broadening your country, region, or city filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((listing) => (
            <ListingCard
              key={listing.listingId}
              listing={listing}
              onChatAdmin={onChatAdmin}
            />
          ))}
        </div>
      )}
    </div>
  );
}
