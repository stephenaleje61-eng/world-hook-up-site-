import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AdminInquiryModal } from './components/AdminInquiryModal';
import { Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { useAuth } from './contexts/AuthContext';
import { OperationType, db, handleFirestoreError } from './lib/firebase';
import {
  getSavedVisitorConversationIds,
  recordVisitorActivity,
  subscribeVisitorConversationsChanged,
} from './lib/visitor';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AvailableConnectionsPage } from './pages/AvailableConnectionsPage';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage, TermsOfServicePage } from './pages/LegalPages';
import { MessagesPage } from './pages/MessagesPage';
import { PicturesPage } from './pages/PicturesPage';
import type {
  Announcement,
  AppView,
  AvailabilityListing,
  Conversation,
  PicturePost,
  SiteSettings,
} from './types';

function detectInitialView(): AppView {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    hash === '#admin' ||
    params.get('admin') === '1'
  ) {
    return 'admin';
  }
  return 'home';
}

export default function App() {
  const { isAdmin } = useAuth();

  const [currentView, setCurrentView] = useState<AppView>(detectInitialView);
  const [selectedCountryFilter, setSelectedCountryFilter] = useState('');

  // Visitor Inquiry Chat Modal (linked to a picture, profile listing, or general inquiry)
  const [inquiryPost, setInquiryPost] = useState<PicturePost | null>(null);
  const [inquiryListing, setInquiryListing] = useState<AvailabilityListing | null>(null);
  const [generalAdminContact, setGeneralAdminContact] = useState(false);

  // Real-time Firestore state
  const [listings, setListings] = useState<AvailabilityListing[]>([]);
  const [posts, setPosts] = useState<PicturePost[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);

  // Capability-scoped visitor conversations stored locally in this browser
  const [savedConvIds, setSavedConvIds] = useState<string[]>(getSavedVisitorConversationIds);
  const [visitorConversations, setVisitorConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  // Record real visitor session on load (when not in admin portal)
  useEffect(() => {
    if (!isAdmin && currentView !== 'admin') {
      void recordVisitorActivity(currentView, true);
    }
  }, [isAdmin]);

  // Sync /admin URL, ?admin=1 & hash navigation cleanly
  useEffect(() => {
    const syncFromLocation = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (
        path === '/admin' ||
        path.startsWith('/admin/') ||
        hash === '#admin' ||
        params.get('admin') === '1'
      ) {
        setCurrentView('admin');
      }
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  // Track saved visitor conversation IDs from localStorage
  useEffect(() => {
    return subscribeVisitorConversationsChanged(() => {
      setSavedConvIds(getSavedVisitorConversationIds());
    });
  }, []);

  // Attach single-document listeners for visitor's own capability-ID conversations
  useEffect(() => {
    if (savedConvIds.length === 0) {
      setVisitorConversations([]);
      return;
    }

    const map = new Map<string, Conversation>();
    const unsubs = savedConvIds.map((convId) =>
      onSnapshot(
        doc(db, 'conversations', convId),
        (snap) => {
          if (snap.exists()) {
            map.set(convId, snap.data() as Conversation);
          } else {
            map.delete(convId);
          }
          const sorted = Array.from(map.values()).sort(
            (a, b) => (b.lastMessageAt?.toMillis?.() ?? 0) - (a.lastMessageAt?.toMillis?.() ?? 0)
          );
          setVisitorConversations(sorted);
        },
        () => undefined
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [savedConvIds.join(',')]);

  // Public gallery & directory real-time listeners
  useEffect(() => {
    const listingsQuery = isAdmin
      ? query(collection(db, 'availabilityListings'), limit(200))
      : query(
          collection(db, 'availabilityListings'),
          where('status', 'in', ['available', 'busy']),
          limit(200)
        );

    const unsubListings = onSnapshot(
      listingsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AvailabilityListing)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setListings(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'availabilityListings');
      }
    );

    const postsQuery = isAdmin
      ? query(collection(db, 'posts'), limit(200))
      : query(
          collection(db, 'posts'),
          where('status', '==', 'published'),
          limit(200)
        );
    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PicturePost)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setPosts(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'posts');
      }
    );

    const annQuery = isAdmin
      ? query(collection(db, 'announcements'), limit(50))
      : query(collection(db, 'announcements'), where('status', '==', 'published'), limit(50));

    const unsubAnn = onSnapshot(
      annQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Announcement)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAnnouncements(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'announcements');
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'platform'),
      (snap) => {
        setSiteSettings(snap.exists() ? (snap.data() as SiteSettings) : null);
      },
      () => undefined
    );

    return () => {
      unsubListings();
      unsubPosts();
      unsubAnn();
      unsubSettings();
    };
  }, [isAdmin]);

  const unreadAdminReplies = visitorConversations.reduce(
    (sum, c) => sum + (c.unreadByVisitor || 0),
    0
  );

  const handleNavigate = (view: AppView) => {
    setCurrentView(view);
    if (!isAdmin && view !== 'admin') {
      void recordVisitorActivity(view, false);
    }
    if (view === 'admin') {
      if (window.location.hash !== '#admin') {
        window.history.pushState(null, '', '/admin');
      }
    } else if (window.location.pathname.startsWith('/admin') || window.location.hash === '#admin') {
      window.history.pushState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChatMePost = (post: PicturePost) => {
    setInquiryListing(null);
    setGeneralAdminContact(false);
    setInquiryPost(post);
  };

  const openChatAdminListing = (listing: AvailabilityListing) => {
    setInquiryPost(null);
    setGeneralAdminContact(false);
    setInquiryListing(listing);
  };

  const openGeneralAdminChat = () => {
    setInquiryPost(null);
    setInquiryListing(null);
    setGeneralAdminContact(true);
  };

  return (
    <div className="min-h-screen bg-[#100D16] text-white flex flex-col">
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        onContactAdmin={openGeneralAdminChat}
        unreadAdminReplies={unreadAdminReplies}
        hasSavedChats={visitorConversations.length > 0}
      />

      {siteSettings?.moderationNotice && (
        <div className="bg-[#1D1728] border-b border-white/10 px-4 py-2 text-center text-xs text-[#B9B0C5]">
          {siteSettings.moderationNotice}
        </div>
      )}

      <main className="flex-1">
        {currentView === 'home' && (
          <HomePage
            listings={listings}
            posts={posts}
            announcements={announcements}
            onNavigate={handleNavigate}
            onChatMePost={openChatMePost}
            onChatAdminListing={openChatAdminListing}
            onContactAdminGeneral={openGeneralAdminChat}
            onSelectRegion={(country) => {
              setSelectedCountryFilter(country);
              handleNavigate('available');
            }}
          />
        )}

        {currentView === 'available' && (
          <AvailableConnectionsPage
            listings={listings}
            initialCountry={selectedCountryFilter}
            onChatAdmin={openChatAdminListing}
          />
        )}

        {currentView === 'pictures' && (
          <PicturesPage
            posts={posts}
            onChatMePost={openChatMePost}
            onContactAdminGeneral={openGeneralAdminChat}
          />
        )}

        {currentView === 'messages' && (
          <MessagesPage
            conversations={visitorConversations}
            activeConversationId={activeConversationId}
            onSelectConversation={setActiveConversationId}
            onContactAdmin={openGeneralAdminChat}
          />
        )}

        {currentView === 'admin' && (
          <AdminDashboardPage
            listings={listings}
            posts={posts}
            announcements={announcements}
            siteSettings={siteSettings}
          />
        )}

        {currentView === 'privacy' && (
          <PrivacyPolicyPage onContactAdmin={openGeneralAdminChat} />
        )}

        {currentView === 'terms' && (
          <TermsOfServicePage onContactAdmin={openGeneralAdminChat} />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#100D16] py-8 pb-24 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#B9B0C5]">
          <div>
            <p className="font-display font-bold text-white">WORLD HOOK-UP &amp; FUN CHAT</p>
            <p className="mt-0.5">Meet People. Make Friends. Connect Worldwide. · Strictly 18+</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('pictures')}
              className="hover:text-white transition-colors"
            >
              Pictures
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('available')}
              className="hover:text-white transition-colors"
            >
              Available People
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('terms')}
              className="hover:text-white transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={openGeneralAdminChat}
              className="hover:text-white transition-colors"
            >
              Chat With Admin
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="text-[#B9B0C5] hover:text-white font-medium transition-colors"
            >
              Admin Login
            </button>
          </div>
        </div>
      </footer>

      <MobileNav
        currentView={currentView}
        onNavigate={handleNavigate}
        onContactAdmin={openGeneralAdminChat}
        unreadAdminReplies={unreadAdminReplies}
        hasSavedChats={visitorConversations.length > 0}
      />

      <AdminInquiryModal
        post={inquiryPost}
        listing={inquiryListing}
        generalContact={generalAdminContact}
        onClose={() => {
          setInquiryPost(null);
          setInquiryListing(null);
          setGeneralAdminContact(false);
        }}
      />
    </div>
  );
}
