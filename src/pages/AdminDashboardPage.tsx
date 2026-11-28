import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Bell,
  CheckCircle2,
  EyeOff,
  Image as ImageIcon,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  MessageSquare,
  PlusCircle,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AdminInquiryInbox } from '../components/admin/AdminInquiryInbox';
import { AdminListingForm } from '../components/admin/AdminListingForm';
import { AdminLoginCard } from '../components/admin/AdminLoginCard';
import { AdminManagePictures } from '../components/admin/AdminManagePictures';
import { ImageUploader } from '../components/ImageUploader';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import type {
  AdminNotification,
  AdminTab,
  Announcement,
  AvailabilityListing,
  ChatMessage,
  Conversation,
  ListingStatus,
  PicturePost,
  SiteSettings,
  VisitorRecord,
} from '../types';

interface AdminDashboardPageProps {
  listings: AvailabilityListing[];
  posts: PicturePost[];
  announcements: Announcement[];
  siteSettings: SiteSettings | null;
}

export function AdminDashboardPage({
  listings,
  posts,
  announcements,
  siteSettings,
}: AdminDashboardPageProps) {
  const { firebaseUser, authReady, verifyingAdmin, isAdmin, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [editingListing, setEditingListing] = useState<AvailabilityListing | null>(null);
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [confirmDeleteListingId, setConfirmDeleteListingId] = useState<string | null>(null);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  // Admin-only real-time listeners
  const [allConversations, setAllConversations] = useState<Conversation[]>([]);
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annImage, setAnnImage] = useState('');
  const [annSaving, setAnnSaving] = useState(false);

  // Settings form
  const [siteName, setSiteName] = useState('WORLD HOOK-UP & FUN CHAT');
  const [tagline, setTagline] = useState('Meet People. Make Friends. Connect Worldwide.');
  const [moderationNotice, setModerationNotice] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (siteSettings) {
      setSiteName(siteSettings.siteName);
      setTagline(siteSettings.tagline);
      setModerationNotice(siteSettings.moderationNotice || '');
    }
  }, [siteSettings]);

  useEffect(() => {
    if (!isAdmin) {
      setAllConversations([]);
      setAllMessages([]);
      setVisitors([]);
      setNotifications([]);
      return;
    }

    const unsubConvs = onSnapshot(
      query(collection(db, 'conversations'), orderBy('lastMessageAt', 'desc')),
      (snap) => {
        setAllConversations(snap.docs.map((d) => d.data() as Conversation));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'conversations');
      }
    );

    const unsubMessages = onSnapshot(
      query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(400)),
      (snap) => {
        setAllMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'messages');
      }
    );

    const unsubVisitors = onSnapshot(
      query(collection(db, 'visitors'), orderBy('lastActiveAt', 'desc'), limit(200)),
      (snap) => {
        setVisitors(snap.docs.map((d) => d.data() as VisitorRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'visitors');
      }
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(80)),
      (snap) => {
        setNotifications(snap.docs.map((d) => d.data() as AdminNotification));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    return () => {
      unsubConvs();
      unsubMessages();
      unsubVisitors();
      unsubNotifs();
    };
  }, [isAdmin]);

  if (!authReady || verifyingAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-8 text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#FF3D8D]/15 border border-[#FF3D8D]/30 flex items-center justify-center mx-auto animate-pulse">
            <ShieldCheck className="w-5 h-5 text-[#FF3D8D]" />
          </div>
          <p className="text-sm font-semibold text-white">
            Checking administrator session...
          </p>
        </div>
      </div>
    );
  }

  // Private gate: render private AdminLoginCard when not authenticated as verified admin
  if (!firebaseUser || !isAdmin) {
    return <AdminLoginCard />;
  }

  // Real Database Analytics
  const publishedPicturesCount = posts.filter((p) => p.status !== 'unpublished').length;
  const totalVisitorsCount = visitors.length;
  const incomingMessagesCount = allMessages.filter((m) => m.senderRole === 'visitor').length;
  const totalUnreadCount = allConversations.reduce((sum, c) => sum + (c.unreadByAdmin || 0), 0);
  const unreadNotifications = notifications.filter((n) => !n.isRead);

  const statCards: { label: string; value: number }[] = [
    { label: 'Total Published Pictures', value: publishedPicturesCount },
    { label: 'Total Visitors', value: totalVisitorsCount },
    { label: 'Total Incoming Messages', value: incomingMessagesCount },
    { label: 'Total Unread Messages', value: totalUnreadCount },
    { label: 'Total Conversations', value: allConversations.length },
    { label: 'All Uploaded Pictures', value: posts.length },
  ];

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Dashboard Analytics', icon: LayoutDashboard },
    { id: 'pictures', label: 'Manage Pictures', icon: ImageIcon },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'manage-people', label: 'Manage Available People', icon: ListChecks },
    { id: 'add-listing', label: 'Add Available Person', icon: PlusCircle },
    { id: 'announcements', label: 'Platform Announcements', icon: Megaphone },
    { id: 'settings', label: 'Website Settings', icon: Settings },
  ];

  const handleMarkNotificationRead = async (notif: AdminNotification) => {
    setShowNotifMenu(false);
    setSelectedInquiryId(notif.conversationId);
    setTab('messages');
    if (!notif.isRead) {
      await updateDoc(doc(db, 'notifications', notif.notificationId), {
        isRead: true,
      }).catch(() => undefined);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadNotifications.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unreadNotifications.slice(0, 50)) {
      batch.update(doc(db, 'notifications', n.notificationId), { isRead: true });
    }
    await batch.commit().catch(() => undefined);
  };

  const handleToggleBlockVisitorRecord = async (visitor: VisitorRecord) => {
    try {
      await updateDoc(doc(db, 'visitors', visitor.visitorId), {
        isBlocked: !visitor.isBlocked,
        lastActiveAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `visitors/${visitor.visitorId}`);
    }
  };

  const handleUpdateListingStatus = async (listing: AvailabilityListing, nextStatus: ListingStatus) => {
    try {
      await updateDoc(doc(db, 'availabilityListings', listing.listingId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `availabilityListings/${listing.listingId}`);
    }
  };

  const handleToggleActive = async (listing: AvailabilityListing) => {
    const isCurrentlyActive = listing.status === 'available' || listing.status === 'busy';
    await handleUpdateListingStatus(listing, isCurrentlyActive ? 'suspended' : 'available');
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await deleteDoc(doc(db, 'availabilityListings', listingId));
      setConfirmDeleteListingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `availabilityListings/${listingId}`);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    setAnnSaving(true);
    const announcementId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'announcements', announcementId), {
        announcementId,
        title: annTitle.trim().slice(0, 140),
        message: annMessage.trim().slice(0, 2000),
        imageUrl: annImage,
        adminId: firebaseUser.uid,
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnImage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${announcementId}`);
    } finally {
      setAnnSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaved(false);
    try {
      await setDoc(doc(db, 'siteSettings', 'platform'), {
        siteName: siteName.trim().slice(0, 100),
        tagline: tagline.trim().slice(0, 160),
        moderationNotice: moderationNotice.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setSettingsSaved(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/platform');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FF3D8D]/15 border border-[#FF3D8D]/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#FF3D8D]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold font-display text-white">
              Administrator Dashboard
            </h1>
            <p className="text-xs text-[#B9B0C5]">
              Server-Verified Session Active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Real-Time Notifications Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifMenu((prev) => !prev)}
              aria-label="Admin message notifications"
              className="relative p-2.5 rounded-xl bg-[#1D1728] hover:bg-[#271F36] border border-white/10 text-white transition-colors"
            >
              <Bell className="w-5 h-5 text-[#FF3D8D]" />
              {unreadNotifications.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF3D8D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications.length > 99 ? '99+' : unreadNotifications.length}
                </span>
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#1D1728] border border-white/15 shadow-2xl z-40 overflow-hidden">
                <div className="p-3.5 border-b border-white/10 flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    New Message Notifications ({unreadNotifications.length})
                  </span>
                  {unreadNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllNotificationsRead()}
                      className="text-[11px] text-[#FF3D8D] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                  {notifications.length === 0 ? (
                    <p className="p-5 text-center text-xs text-[#B9B0C5]">
                      No incoming message notifications yet.
                    </p>
                  ) : (
                    notifications.slice(0, 20).map((n) => (
                      <button
                        key={n.notificationId}
                        type="button"
                        onClick={() => void handleMarkNotificationRead(n)}
                        className={`w-full p-3.5 text-left transition-colors hover:bg-white/5 ${
                          !n.isRead ? 'bg-[#FF3D8D]/10' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#FF3D8D] truncate">
                            {n.postTitle || 'Picture Inquiry'}
                          </span>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#FF3D8D] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-white truncate mt-0.5">{n.preview}</p>
                        <p className="text-[10px] font-mono text-[#B9B0C5]/70 mt-1">
                          {n.createdAt?.toDate ? n.createdAt.toDate().toLocaleString() : ''}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setTab('pictures')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Upload Pictures</span>
          </button>
        </div>
      </div>

      {/* Live Unread Alert Strip */}
      {totalUnreadCount > 0 && tab !== 'messages' && (
        <div className="mb-6 p-3.5 rounded-2xl bg-[#FF3D8D]/15 border border-[#FF3D8D]/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-white">
            <Bell className="w-4 h-4 text-[#FF3D8D] shrink-0" />
            <span>
              You have <strong className="font-mono tabular-nums">{totalUnreadCount}</strong> unread visitor{' '}
              {totalUnreadCount === 1 ? 'message' : 'messages'} waiting for your reply.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className="px-4 py-1.5 rounded-xl bg-[#FF3D8D] text-white text-xs font-bold"
          >
            Open Messages
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'manage-people') setEditingListing(null);
                    setTab(item.id);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors text-left ${
                    active
                      ? 'bg-[#FF3D8D] text-white'
                      : 'text-[#B9B0C5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'messages' && totalUnreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-white text-[#100D16] text-[10px] font-bold tabular-nums">
                      {totalUnreadCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="my-1.5 border-t border-white/10" />
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="lg:col-span-9 bg-[#1D1728] border border-white/10 rounded-2xl p-5 sm:p-6">
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h2 className="text-xl font-bold font-display text-white">
                  Admin Dashboard Analytics
                </h2>
                <p className="text-xs text-[#B9B0C5] mt-1">
                  Real-time metrics synced directly from Cloud Firestore.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {statCards.map((stat) => (
                  <div
                    key={stat.label}
                    className="p-4 rounded-xl bg-[#100D16] border border-white/10 space-y-1"
                  >
                    <p className="text-2xl font-extrabold font-mono text-white tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-xs text-[#B9B0C5] leading-snug">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Recently Uploaded Pictures & Recent Visitor Activities */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="p-4 rounded-2xl bg-[#100D16] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Recently Uploaded Pictures</h3>
                    <button
                      type="button"
                      onClick={() => setTab('pictures')}
                      className="text-xs text-[#FF3D8D] hover:underline"
                    >
                      Manage Pictures
                    </button>
                  </div>
                  {posts.length === 0 ? (
                    <p className="text-xs text-[#B9B0C5] py-4">No pictures uploaded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {posts.slice(0, 5).map((p) => (
                        <div
                          key={p.postId}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#1D1728] border border-white/5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.imageUrl}
                              alt={p.title || p.userName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {p.title || p.userName}
                              </p>
                              <p className="text-[11px] text-[#B9B0C5] truncate">
                                {p.country || 'Worldwide'} ·{' '}
                                {p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString() : ''}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-mono font-bold shrink-0 ${
                              p.status === 'unpublished' ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {p.status === 'unpublished' ? 'HIDDEN' : 'LIVE'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#100D16] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[#852DFF]" />
                      <span>Recent Visitor Activities</span>
                    </h3>
                    <span className="text-[11px] font-mono text-[#B9B0C5] tabular-nums">
                      {visitors.length} tracked
                    </span>
                  </div>
                  {visitors.length === 0 ? (
                    <p className="text-xs text-[#B9B0C5] py-4">No visitor sessions recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {visitors.slice(0, 8).map((v) => (
                        <div
                          key={v.visitorId}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#1D1728] border border-white/5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {v.visitorName || 'Visitor'}{' '}
                              <span className="font-mono font-normal text-[#B9B0C5]/70">
                                ({v.visitorId.slice(4, 10)})
                              </span>
                            </p>
                            <p className="text-[11px] text-[#B9B0C5] truncate">
                              Last page: {v.lastView} · {v.visitCount}{' '}
                              {v.visitCount === 1 ? 'visit' : 'visits'} ·{' '}
                              {v.lastActiveAt?.toDate
                                ? v.lastActiveAt.toDate().toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleBlockVisitorRecord(v)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                              v.isBlocked
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            <span>{v.isBlocked ? 'Unblock' : 'Block'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'pictures' && <AdminManagePictures posts={posts} />}

          {tab === 'messages' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold font-display text-white">Messages</h2>
                <p className="text-xs text-[#B9B0C5] mt-1">
                  View incoming visitor inquiries linked to specific pictures, reply with text or images, search history, and block or report abusive visitors.
                </p>
              </div>
              <AdminInquiryInbox
                inquiries={allConversations}
                visitors={visitors}
                selectedId={selectedInquiryId}
                onSelect={setSelectedInquiryId}
              />
            </div>
          )}

          {tab === 'manage-people' && (
            <div className="space-y-5">
              {editingListing ? (
                <AdminListingForm
                  editingListing={editingListing}
                  onSaved={() => {
                    setEditingListing(null);
                  }}
                  onCancel={() => setEditingListing(null)}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold font-display text-white">
                        Manage Available People
                      </h2>
                      <p className="text-xs text-[#B9B0C5] mt-0.5">
                        Deactivated or expired profiles are automatically hidden from public visitors.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingListing(null);
                        setTab('add-listing');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#FF3D8D] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Add New Person</span>
                    </button>
                  </div>

                  {listings.length === 0 ? (
                    <p className="text-sm text-[#B9B0C5]">No profiles published yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {listings.map((item) => {
                        const isActive = item.status === 'available' || item.status === 'busy';
                        const inquiryTotal = allConversations.filter(
                          (c) => c.listingId === item.listingId
                        ).length;
                        return (
                          <div
                            key={item.listingId}
                            className="p-4 rounded-xl bg-[#100D16] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <img
                                src={item.imageUrl}
                                alt={item.displayName}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-bold text-white truncate">
                                    {item.displayName}, {item.age} — {item.title}
                                  </p>
                                  <span
                                    className={`text-[10px] font-mono font-bold shrink-0 ${
                                      isActive ? 'text-emerald-400' : 'text-amber-400'
                                    }`}
                                  >
                                    {isActive ? 'ACTIVE' : 'HIDDEN'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#B9B0C5] truncate">
                                  {item.city}, {item.region}, {item.country} · {inquiryTotal} inquiries
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleToggleActive(item)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                                  isActive
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {isActive ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>

                              <select
                                value={item.status}
                                onChange={(e) =>
                                  void handleUpdateListingStatus(
                                    item,
                                    e.target.value as ListingStatus
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-[#1D1728] border border-white/10 text-xs text-white"
                              >
                                <option value="available">Available</option>
                                <option value="busy">Limited</option>
                                <option value="suspended">Deactivated</option>
                                <option value="expired">Expired</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => setEditingListing(item)}
                                className="px-3 py-1.5 rounded-lg bg-[#271F36] text-xs font-semibold text-white"
                              >
                                Edit
                              </button>

                              {confirmDeleteListingId === item.listingId ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteListing(item.listingId)}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-xs font-bold text-white"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteListingId(null)}
                                    className="px-2 py-1.5 rounded-lg bg-white/10 text-xs text-[#B9B0C5]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteListingId(item.listingId)}
                                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-xs font-semibold text-rose-300"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'add-listing' && (
            <AdminListingForm
              onSaved={() => {
                setTab('manage-people');
              }}
            />
          )}

          {tab === 'announcements' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold font-display text-white">
                Platform Announcements
              </h2>
              <form
                onSubmit={handlePublishAnnouncement}
                className="p-4 rounded-xl bg-[#100D16] border border-white/10 space-y-3"
              >
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
                />
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={2000}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Write your announcement message..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1D1728] border border-white/10 text-sm text-white"
                />
                <ImageUploader
                  label="Optional Banner Image"
                  folder="/announcements"
                  currentUrl={annImage}
                  onUploaded={setAnnImage}
                  allowCamera={false}
                />
                <button
                  type="submit"
                  disabled={annSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#FF3D8D] text-white text-sm font-semibold disabled:opacity-50"
                >
                  {annSaving ? 'Publishing...' : 'Publish Announcement'}
                </button>
              </form>

              <div className="space-y-3">
                {announcements.map((a) => (
                  <div
                    key={a.announcementId}
                    className="p-4 rounded-xl bg-[#100D16] border border-white/10 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{a.title}</p>
                      <p className="text-xs text-[#B9B0C5] mt-1">{a.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteDoc(doc(db, 'announcements', a.announcementId));
                        } catch (err) {
                          handleFirestoreError(
                            err,
                            OperationType.DELETE,
                            `announcements/${a.announcementId}`
                          );
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-semibold shrink-0"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl">
              <h2 className="text-xl font-bold font-display text-white">Website Settings</h2>
              <div>
                <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
                  Platform Name
                </label>
                <input
                  type="text"
                  required
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B9B0C5] mb-1">Tagline</label>
                <input
                  type="text"
                  required
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
                  Top Notice Banner (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={moderationNotice}
                  onChange={(e) => setModerationNotice(e.target.value)}
                  placeholder="Optional notice displayed to visitors across the site"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white"
                />
              </div>
              {settingsSaved && (
                <p className="text-xs text-emerald-400">Website settings saved.</p>
              )}
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#FF3D8D] text-white text-sm font-semibold"
              >
                Save Website Settings
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
