import { Globe, Home, Image as ImageIcon, MessageSquareHeart } from 'lucide-react';
import type { AppView } from '../types';

interface MobileNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onContactAdmin: () => void;
  unreadAdminReplies: number;
  hasSavedChats: boolean;
}

export function MobileNav({
  currentView,
  onNavigate,
  onContactAdmin,
  unreadAdminReplies,
  hasSavedChats,
}: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#100D16]/95 backdrop-blur-md border-t border-white/10"
    >
      <div className="grid grid-cols-4 items-center h-14 px-1">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            currentView === 'home' ? 'text-[#FF3D8D]' : 'text-[#B9B0C5] hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
            Home
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('available')}
          className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            currentView === 'available' ? 'text-[#FF3D8D]' : 'text-[#B9B0C5] hover:text-white'
          }`}
        >
          <Globe className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
            People
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pictures')}
          className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            currentView === 'pictures' ? 'text-[#FF3D8D]' : 'text-[#B9B0C5] hover:text-white'
          }`}
        >
          <ImageIcon className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
            Pictures
          </span>
        </button>

        <button
          type="button"
          onClick={() => (hasSavedChats ? onNavigate('messages') : onContactAdmin())}
          className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            currentView === 'messages' ? 'text-[#FF3D8D]' : 'text-[#B9B0C5] hover:text-white'
          }`}
        >
          <MessageSquareHeart className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
            {hasSavedChats ? 'My Chats' : 'Chat Admin'}
          </span>
          {unreadAdminReplies > 0 && (
            <span className="absolute top-1.5 right-6 w-2 h-2 rounded-full bg-[#FF3D8D]" />
          )}
        </button>
      </div>
    </nav>
  );
}
