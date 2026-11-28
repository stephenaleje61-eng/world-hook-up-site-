import { MessageSquareHeart, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import type { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onContactAdmin: () => void;
  unreadAdminReplies: number;
  hasSavedChats: boolean;
}

export function Header({
  currentView,
  onNavigate,
  onContactAdmin,
  unreadAdminReplies,
  hasSavedChats,
}: HeaderProps) {
  const { isAdmin } = useAuth();

  const navItems: { id: AppView; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'available', label: 'Available People' },
    { id: 'pictures', label: 'Pictures' },
    ...(hasSavedChats
      ? [
          {
            id: 'messages' as AppView,
            label:
              unreadAdminReplies > 0
                ? `My Chats (${unreadAdminReplies})`
                : 'My Chats',
          },
        ]
      : []),
    { id: 'privacy', label: 'Privacy' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#100D16]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3D8D] rounded-lg"
        >
          <BrandLogo size={28} />
          <span className="font-display font-bold text-sm sm:text-base tracking-tight text-white">
            WORLD HOOK-UP &amp; FUN CHAT
          </span>
        </button>

        {/* Zone 2: Clean Visitor Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#B9B0C5]"
        >
          {navItems.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-white border-[#FF3D8D]'
                    : 'border-transparent hover:text-white hover:border-white/25'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              currentView === 'admin'
                ? 'text-[#FF3D8D] border-[#FF3D8D]'
                : isAdmin
                  ? 'text-[#FF3D8D] border-transparent hover:border-[#FF3D8D]/50'
                  : 'border-transparent hover:text-white hover:border-white/25'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin Dashboard</span>
          </button>
        </nav>

        {/* Zone 3: Admin Portal & Primary Visitor CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`lg:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
              currentView === 'admin'
                ? 'bg-[#FF3D8D] border-[#FF3D8D] text-white'
                : 'bg-[#1D1728] border-white/15 text-white hover:bg-[#271F36]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#FF3D8D]" />
            <span>Admin</span>
          </button>

          <button
            type="button"
            onClick={onContactAdmin}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] hover:opacity-95 text-white text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" />
            <span>Chat With Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
}
