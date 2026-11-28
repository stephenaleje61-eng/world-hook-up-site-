import React, { useEffect, useRef, useState } from 'react';
import { Ban, MessageSquare, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { ImageUploader } from '../components/ImageUploader';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  getSavedVisitorName,
  getVisitorDocId,
  recordVisitorActivity,
  saveVisitorName,
} from '../lib/visitor';
import type { Conversation, ThreadMessage } from '../types';

interface MessagesPageProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (convId: string) => void;
  onContactAdmin: () => void;
}

export function MessagesPage({
  conversations,
  activeConversationId,
  onSelectConversation,
  onContactAdmin,
}: MessagesPageProps) {
  const [visitorName, setVisitorName] = useState(() => getSavedVisitorName() || '');
  const [text, setText] = useState('');
  const [attachedImageUrl, setAttachedImageUrl] = useState('');
  const [isVisitorBlocked, setIsVisitorBlocked] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const visitorId = getVisitorDocId();

  const selectedConv =
    conversations.find((c) => c.conversationId === activeConversationId) ||
    conversations[0] ||
    null;

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'visitors', visitorId),
      (snap) => {
        setIsVisitorBlocked(Boolean(snap.exists() && snap.data()?.isBlocked === true));
      },
      () => undefined
    );
    return () => unsub();
  }, [visitorId]);

  useEffect(() => {
    if (!selectedConv) return;
    if ((selectedConv.unreadByVisitor || 0) > 0) {
      void updateDoc(doc(db, 'conversations', selectedConv.conversationId), {
        unreadByVisitor: 0,
      }).catch(() => undefined);
    }
    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [selectedConv?.conversationId, selectedConv?.threadMessages?.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConv || isVisitorBlocked) return;
    const trimmed = text.trim();
    if (!trimmed && !attachedImageUrl) return;

    const currentThread = selectedConv.threadMessages || [];
    if (currentThread.length >= 120) return;

    const cleanName = (visitorName.trim() || selectedConv.visitorName || 'Visitor').slice(0, 80);
    saveVisitorName(cleanName);
    setSending(true);

    await recordVisitorActivity('messages', false);

    const messageId = `vmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const nextMsg: ThreadMessage = {
      messageId,
      senderRole: 'visitor',
      senderName: cleanName,
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAtIso: new Date().toISOString(),
    };

    const previewText = (trimmed || 'Sent a picture attachment').slice(0, 1500);
    const batch = writeBatch(db);

    batch.update(doc(db, 'conversations', selectedConv.conversationId), {
      visitorName: cleanName,
      threadMessages: [...currentThread, nextMsg],
      lastMessage: previewText,
      lastSenderRole: 'visitor',
      unreadByAdmin: (selectedConv.unreadByAdmin || 0) + 1,
      unreadByVisitor: 0,
      lastMessageAt: serverTimestamp(),
    });

    batch.set(doc(db, 'messages', messageId), {
      messageId,
      conversationId: selectedConv.conversationId,
      visitorId,
      postId: selectedConv.listingId.slice(0, 128),
      postTitle: selectedConv.listingTitle.slice(0, 140),
      senderRole: 'visitor',
      senderName: cleanName,
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      recipientRole: 'admin',
      type: 'new_message',
      conversationId: selectedConv.conversationId,
      visitorId,
      visitorName: cleanName,
      postTitle: selectedConv.listingTitle.slice(0, 140),
      preview: `${cleanName}: ${previewText}`.slice(0, 300),
      isRead: false,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setText('');
      setAttachedImageUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${selectedConv.conversationId}`);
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold font-display text-white">
            My Chats with Website Administrator
          </h1>
          <p className="text-sm text-[#B9B0C5] mt-1">
            Continue your private conversations about pictures and connections anytime from this browser session.
          </p>
        </div>
        <button
          type="button"
          onClick={onContactAdmin}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>New Inquiry to Admin</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[62vh]">
        {/* Conversation List */}
        <aside className="lg:col-span-4 bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[65vh]">
          <div className="p-4 border-b border-white/10 text-xs font-semibold text-[#B9B0C5]">
            Your Conversations ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-white/5">
            {conversations.length === 0 ? (
              <div className="p-6 text-center space-y-2 text-sm text-[#B9B0C5]">
                <MessageSquare className="w-6 h-6 text-[#FF3D8D] mx-auto" />
                <p>No conversations started yet.</p>
                <p className="text-xs text-[#B9B0C5]/70">
                  Click CHAT ME on any picture to start a private conversation.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const unread = conv.unreadByVisitor || 0;
                const isSelected = selectedConv?.conversationId === conv.conversationId;
                return (
                  <button
                    key={conv.conversationId}
                    type="button"
                    onClick={() => onSelectConversation(conv.conversationId)}
                    className={`w-full p-4 text-left flex items-start gap-3 transition-colors ${
                      isSelected ? 'bg-[#FF3D8D]/15' : 'hover:bg-white/5'
                    }`}
                  >
                    {conv.listingImageUrl ? (
                      <img
                        src={conv.listingImageUrl}
                        alt={conv.listingTitle}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#271F36] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5 text-[#FF3D8D]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white truncate">
                          {conv.listingTitle || 'Administrator Inquiry'}
                        </p>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FF3D8D] text-white text-[10px] font-bold tabular-nums">
                            {unread}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#B9B0C5] truncate mt-0.5">{conv.lastMessage}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Thread */}
        <section className="lg:col-span-8 bg-[#1D1728] border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[65vh]">
          {!selectedConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <p className="text-sm text-[#B9B0C5]">
                Select a conversation or start a new private chat with the Website Administrator.
              </p>
              <button
                type="button"
                onClick={onContactAdmin}
                className="px-5 py-2.5 rounded-xl bg-[#FF3D8D] text-white text-xs font-bold"
              >
                CHAT WITH ADMIN
              </button>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#171220]">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedConv.listingImageUrl && (
                    <img
                      src={selectedConv.listingImageUrl}
                      alt={selectedConv.listingTitle}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#FF3D8D]">
                      Private Chat with Website Administrator
                    </p>
                    <h2 className="text-base font-bold font-display text-white truncate">
                      {selectedConv.listingTitle}
                    </h2>
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={80}
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Your display name"
                  className="px-3 py-1.5 rounded-lg bg-[#100D16] border border-white/10 text-xs text-white focus:outline-none focus:border-[#FF3D8D]"
                />
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#100D16]/60">
                {(selectedConv.threadMessages || []).map((msg) => {
                  const isVisitor = msg.senderRole === 'visitor';
                  return (
                    <div
                      key={msg.messageId}
                      className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed space-y-2 ${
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
                      <span className="text-[10px] font-mono text-[#B9B0C5]/65 mt-1 px-1 tabular-nums">
                        {formatTimestamp(msg.createdAtIso)}
                      </span>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {attachedImageUrl && (
                <div className="px-4 py-2 bg-[#14101D] border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={attachedImageUrl}
                      alt="Attachment preview"
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                    <span className="text-xs text-emerald-400 truncate">Picture attached</span>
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
                  placeholder="Write a message to the administrator..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/50 focus:outline-none focus:border-[#FF3D8D] disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={sending || isVisitorBlocked || (!text.trim() && !attachedImageUrl)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 min-h-[42px]"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
