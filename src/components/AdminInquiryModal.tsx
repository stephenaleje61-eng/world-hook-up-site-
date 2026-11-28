import React, { useEffect, useRef, useState } from 'react';
import { Ban, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ImageUploader } from './ImageUploader';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  buildInquiryConversationId,
  getOrCreateVisitorKey,
  getSavedVisitorName,
  getVisitorDocId,
  recordVisitorActivity,
  rememberVisitorConversationId,
  saveVisitorName,
} from '../lib/visitor';
import type {
  AvailabilityListing,
  Conversation,
  ConversationTargetType,
  PicturePost,
  ThreadMessage,
} from '../types';

interface AdminInquiryModalProps {
  post?: PicturePost | null;
  listing?: AvailabilityListing | null;
  generalContact?: boolean;
  existingConversationId?: string | null;
  onClose: () => void;
}

export function AdminInquiryModal({
  post = null,
  listing = null,
  generalContact = false,
  existingConversationId = null,
  onClose,
}: AdminInquiryModalProps) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [isVisitorBlocked, setIsVisitorBlocked] = useState(false);
  const [visitorName, setVisitorName] = useState(() => getSavedVisitorName() || '');
  const [text, setText] = useState('');
  const [attachedImageUrl, setAttachedImageUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isOpen = Boolean(post || listing || generalContact || existingConversationId);

  const targetType: ConversationTargetType = post
    ? 'picture'
    : listing
      ? 'listing'
      : conversation?.targetType || 'general';

  const targetListingId =
    post?.postId ||
    listing?.listingId ||
    conversation?.listingId ||
    'general_admin_support';

  const targetTitle = post
    ? post.title || post.caption || `Picture by ${post.userName}`
    : listing
      ? `${listing.displayName} (${listing.age}) — ${listing.title}`
      : conversation?.listingTitle || 'Private Chat with Website Administrator';

  const targetImageUrl =
    post?.imageUrl || listing?.imageUrl || conversation?.listingImageUrl || '';

  const targetLocation = post
    ? [post.city, post.region, post.country].filter(Boolean).join(', ')
    : listing
      ? `${listing.city}, ${listing.region}, ${listing.country}`
      : '';

  const visitorKey = getOrCreateVisitorKey();
  const visitorId = getVisitorDocId();
  const convId = existingConversationId || buildInquiryConversationId(visitorKey, targetListingId);

  useEffect(() => {
    if (!isOpen) {
      setConversation(null);
      setAttachedImageUrl('');
      setError(null);
      return;
    }

    const convRef = doc(db, 'conversations', convId);
    const unsubConv = onSnapshot(
      convRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Conversation;
          setConversation(data);
          rememberVisitorConversationId(convId);
          if (data.visitorName && !visitorName) {
            setVisitorName(data.visitorName);
          }
          if ((data.unreadByVisitor || 0) > 0) {
            void updateDoc(convRef, { unreadByVisitor: 0 }).catch(() => undefined);
          }
          window.setTimeout(() => {
            bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 60);
        } else {
          setConversation(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `conversations/${convId}`);
      }
    );

    const visitorRef = doc(db, 'visitors', visitorId);
    const unsubVisitor = onSnapshot(
      visitorRef,
      (snap) => {
        setIsVisitorBlocked(Boolean(snap.exists() && snap.data()?.isBlocked === true));
      },
      () => undefined
    );

    return () => {
      unsubConv();
      unsubVisitor();
    };
  }, [isOpen, convId, visitorId]);

  if (!isOpen) return null;

  const messages: ThreadMessage[] = conversation?.threadMessages || [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVisitorBlocked) {
      setError('Messaging has been restricted for this session by the administrator.');
      return;
    }

    const trimmed = text.trim();
    if (!trimmed && !attachedImageUrl) return;

    if (messages.length >= 120) {
      setError('This conversation reached the message limit.');
      return;
    }

    const cleanVisitorName = (visitorName.trim() || 'Visitor').slice(0, 80);
    saveVisitorName(cleanVisitorName);

    setSending(true);
    setError(null);

    // Ensure visitor session record exists before conversation/message batch
    await recordVisitorActivity('chat', false);

    const messageId = `vmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nextMsg: ThreadMessage = {
      messageId,
      senderRole: 'visitor',
      senderName: cleanVisitorName,
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAtIso: new Date().toISOString(),
    };

    const previewText = (trimmed || 'Sent a picture attachment').slice(0, 1500);
    const batch = writeBatch(db);
    const convRef = doc(db, 'conversations', convId);

    if (!conversation) {
      batch.set(convRef, {
        conversationId: convId,
        type: 'admin_inquiry',
        targetType,
        visitorId,
        visitorName: cleanVisitorName,
        listingId: targetListingId.slice(0, 128),
        listingTitle: targetTitle.slice(0, 140),
        listingImageUrl: targetImageUrl.slice(0, 500),
        status: 'open',
        lastMessage: previewText,
        lastSenderRole: 'visitor',
        unreadByAdmin: 1,
        unreadByVisitor: 0,
        threadMessages: [nextMsg],
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(convRef, {
        visitorName: cleanVisitorName,
        threadMessages: [...messages, nextMsg],
        lastMessage: previewText,
        lastSenderRole: 'visitor',
        unreadByAdmin: (conversation.unreadByAdmin || 0) + 1,
        unreadByVisitor: 0,
        lastMessageAt: serverTimestamp(),
      });
    }

    // Store permanent record in top-level messages collection
    batch.set(doc(db, 'messages', messageId), {
      messageId,
      conversationId: convId,
      visitorId,
      postId: targetListingId.slice(0, 128),
      postTitle: targetTitle.slice(0, 140),
      senderRole: 'visitor',
      senderName: cleanVisitorName,
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
    });

    // Real-time Admin Notification
    batch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      recipientRole: 'admin',
      type: conversation ? 'new_message' : 'new_conversation',
      conversationId: convId,
      visitorId,
      visitorName: cleanVisitorName,
      postTitle: targetTitle.slice(0, 140),
      preview: `${cleanVisitorName}: ${previewText}`.slice(0, 300),
      isRead: false,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      rememberVisitorConversationId(convId);
      setText('');
      setAttachedImageUrl('');
    } catch (err) {
      setError('Failed to send message. Please try again.');
      handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
    } finally {
      setSending(false);
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg bg-[#1D1728] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with Linked Picture / Listing */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#171220]">
          <div className="flex items-center gap-3 min-w-0">
            {targetImageUrl ? (
              <img
                src={targetImageUrl}
                alt={targetTitle}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#852DFF]/20 border border-[#852DFF]/40 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#FF3D8D]" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#FF3D8D]">
                Private Chat · Website Administrator
              </p>
              <h3 className="text-sm sm:text-base font-bold font-display text-white truncate">
                {targetTitle}
              </h3>
              {targetLocation && (
                <p className="text-[11px] text-[#B9B0C5] truncate">{targetLocation}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="p-2 rounded-xl text-[#B9B0C5] hover:text-white hover:bg-white/5 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visitor Name Bar */}
        <div className="px-4 py-2.5 border-b border-white/10 bg-[#14101D] flex items-center gap-2.5">
          <label
            htmlFor="visitor-chat-name"
            className="text-xs text-[#B9B0C5] whitespace-nowrap shrink-0"
          >
            Your Name:
          </label>
          <input
            id="visitor-chat-name"
            type="text"
            maxLength={80}
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
            placeholder="Visitor (optional nickname)"
            className="flex-1 px-3 py-1.5 rounded-lg bg-[#100D16] border border-white/10 text-xs text-white placeholder:text-[#B9B0C5]/45 focus:outline-none focus:border-[#FF3D8D]"
          />
        </div>

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] bg-[#100D16]/60">
          <div className="p-3 rounded-xl bg-[#1D1728] border border-white/10 text-xs text-[#B9B0C5] leading-relaxed">
            Asking about: <span className="text-white font-semibold">{targetTitle}</span>
            {listing?.contactType ? (
              <span className="block mt-1 text-[#B9B0C5]/85">
                Note: {listing.contactType}
              </span>
            ) : null}
            <span className="block mt-1 text-[#B9B0C5]/75">
              Conversation saved automatically to your browser session so you can continue anytime and read replies here or under My Chats.
            </span>
          </div>

          {messages.length === 0 ? (
            <p className="text-center text-xs text-[#B9B0C5] py-8">
              Send a message or attach a picture below to start chatting privately with the administrator.
            </p>
          ) : (
            messages.map((msg) => {
              const isVisitor = msg.senderRole === 'visitor';
              return (
                <div
                  key={msg.messageId}
                  className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed space-y-2 ${
                      isVisitor
                        ? 'bg-[#FF3D8D] text-white rounded-br-sm'
                        : 'bg-[#1D1728] border border-white/10 text-white rounded-bl-sm'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-semibold ${
                        isVisitor ? 'text-white/85' : 'text-[#FF3D8D]'
                      }`}
                    >
                      {isVisitor ? msg.senderName : 'Website Administrator'}
                    </p>
                    {msg.imageUrl && (
                      <a
                        href={msg.imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-xl overflow-hidden border border-white/15"
                      >
                        <img
                          src={msg.imageUrl}
                          alt="Chat attachment"
                          referrerPolicy="no-referrer"
                          className="max-h-52 w-auto object-cover"
                        />
                      </a>
                    )}
                    {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                  </div>
                  <span className="text-[10px] font-mono text-[#B9B0C5]/70 mt-1 px-1 tabular-nums">
                    {formatTimestamp(msg.createdAtIso)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Attached Image Preview */}
        {attachedImageUrl && (
          <div className="px-4 py-2 bg-[#14101D] border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={attachedImageUrl}
                alt="Attachment preview"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-cover border border-white/15 shrink-0"
              />
              <span className="text-xs text-emerald-400 truncate">Picture attached and ready to send</span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImageUrl('')}
              aria-label="Remove attachment"
              className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {isVisitorBlocked && (
          <div className="px-4 py-2.5 bg-rose-500/10 border-t border-rose-500/30 flex items-center gap-2 text-xs text-rose-300">
            <Ban className="w-4 h-4 shrink-0" />
            <span>Messaging has been restricted for this session by the administrator.</span>
          </div>
        )}

        {error && <p className="px-4 pt-2 text-xs text-rose-400">{error}</p>}

        {/* Input + Picture Attach */}
        <form
          onSubmit={handleSend}
          className="p-3 sm:p-4 border-t border-white/10 bg-[#171220] flex items-center gap-2"
        >
          <ImageUploader
            label="Attach picture"
            authMode="visitor"
            iconOnly
            onUploaded={setAttachedImageUrl}
          />
          <input
            type="text"
            disabled={isVisitorBlocked}
            maxLength={1500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/50 focus:outline-none focus:border-[#FF3D8D] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={sending || isVisitorBlocked || (!text.trim() && !attachedImageUrl)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-opacity disabled:opacity-50 min-h-[42px]"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
