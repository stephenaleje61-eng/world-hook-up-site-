import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Flag,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ImageUploader } from '../ImageUploader';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import type { Conversation, ThreadMessage, VisitorRecord } from '../../types';

interface AdminInquiryInboxProps {
  inquiries: Conversation[];
  visitors: VisitorRecord[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export function AdminInquiryInbox({
  inquiries,
  visitors,
  selectedId,
  onSelect,
}: AdminInquiryInboxProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'resolved' | 'flagged'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [text, setText] = useState('');
  const [attachedImageUrl, setAttachedImageUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDeleteConvId, setConfirmDeleteConvId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const filteredInquiries = inquiries.filter((c) => {
    if (filterStatus !== 'all' && c.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${c.visitorName || ''} ${c.listingTitle || ''} ${c.lastMessage || ''} ${c.listingId || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const active =
    filteredInquiries.find((c) => c.conversationId === selectedId) ||
    filteredInquiries[0] ||
    null;

  const activeVisitorRecord = active
    ? visitors.find((v) => v.visitorId === active.visitorId) || null
    : null;
  const isVisitorBlocked = Boolean(activeVisitorRecord?.isBlocked);

  useEffect(() => {
    if (!active) return;

    if ((active.unreadByAdmin || 0) > 0) {
      void updateDoc(doc(db, 'conversations', active.conversationId), {
        unreadByAdmin: 0,
      }).catch(() => undefined);
    }

    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [active?.conversationId, active?.threadMessages?.length]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || (!text.trim() && !attachedImageUrl)) return;
    const trimmed = text.trim();
    const existingMessages = active.threadMessages || [];
    if (existingMessages.length >= 120) return;

    const messageId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const replyMsg: ThreadMessage = {
      messageId,
      senderRole: 'admin',
      senderName: 'Website Administrator',
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAtIso: new Date().toISOString(),
    };

    const previewText = (trimmed || 'Sent a picture').slice(0, 1500);
    setSending(true);

    const batch = writeBatch(db);
    batch.update(doc(db, 'conversations', active.conversationId), {
      threadMessages: [...existingMessages, replyMsg],
      lastMessage: previewText,
      lastSenderRole: 'admin',
      lastMessageAt: serverTimestamp(),
      unreadByAdmin: 0,
      unreadByVisitor: (active.unreadByVisitor || 0) + 1,
    });

    batch.set(doc(db, 'messages', messageId), {
      messageId,
      conversationId: active.conversationId,
      visitorId: active.visitorId,
      postId: active.listingId.slice(0, 128),
      postTitle: active.listingTitle.slice(0, 140),
      senderRole: 'admin',
      senderName: 'Website Administrator',
      text: trimmed.slice(0, 1500),
      ...(attachedImageUrl ? { imageUrl: attachedImageUrl.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setText('');
      setAttachedImageUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${active.conversationId}`);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteSingleMessage = async (msgId: string) => {
    if (!active) return;
    const nextThread = (active.threadMessages || []).filter((m) => m.messageId !== msgId);
    const lastEntry = nextThread[nextThread.length - 1];
    try {
      await updateDoc(doc(db, 'conversations', active.conversationId), {
        threadMessages: nextThread,
        lastMessage: lastEntry
          ? lastEntry.text || 'Picture attachment'
          : 'Message removed by administrator',
        lastSenderRole: lastEntry ? lastEntry.senderRole : 'admin',
        lastMessageAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'messages', msgId)).catch(() => undefined);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${active.conversationId}`);
    }
  };

  const handleSetStatus = async (conv: Conversation, nextStatus: 'open' | 'resolved' | 'flagged') => {
    try {
      await updateDoc(doc(db, 'conversations', conv.conversationId), {
        status: nextStatus,
        ...(nextStatus === 'flagged' ? { flagReason: 'Flagged by administrator' } : {}),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `conversations/${conv.conversationId}`);
    }
  };

  const handleToggleBlockVisitor = async (conv: Conversation) => {
    const vRef = doc(db, 'visitors', conv.visitorId);
    try {
      const snap = await getDoc(vRef);
      if (!snap.exists()) {
        await setDoc(vRef, {
          visitorId: conv.visitorId,
          visitorName: conv.visitorName || 'Visitor',
          lastView: 'chat',
          visitCount: 1,
          isBlocked: true,
          createdAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
        });
      } else {
        const nextBlocked = !Boolean(snap.data()?.isBlocked);
        await updateDoc(vRef, {
          isBlocked: nextBlocked,
          lastActiveAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `visitors/${conv.visitorId}`);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await deleteDoc(doc(db, 'conversations', convId));
      setConfirmDeleteConvId(null);
      if (selectedId === convId) onSelect(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `conversations/${convId}`);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(undefined, {
        year: 'numeric',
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[580px]">
      {/* Left: Searchable Conversation List */}
      <div className="lg:col-span-4 bg-[#100D16] border border-white/10 rounded-xl overflow-hidden flex flex-col max-h-[640px]">
        <div className="p-3.5 border-b border-white/10 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#B9B0C5] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search visitor, picture title, message..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#1D1728] border border-white/10 text-xs text-white placeholder:text-[#B9B0C5]/50 focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#1D1728]">
            {(['all', 'open', 'resolved', 'flagged'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`py-1 rounded text-[11px] font-semibold capitalize transition-colors ${
                  filterStatus === st
                    ? 'bg-[#FF3D8D] text-white'
                    : 'text-[#B9B0C5] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/5">
          {filteredInquiries.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#B9B0C5] space-y-2">
              <MessageSquare className="w-6 h-6 text-[#FF3D8D] mx-auto" />
              <p>No conversations match this filter.</p>
            </div>
          ) : (
            filteredInquiries.map((conv) => {
              const unread = conv.unreadByAdmin || 0;
              const isSelected = active?.conversationId === conv.conversationId;
              const updatedDate = conv.lastMessageAt?.toDate
                ? conv.lastMessageAt.toDate().toLocaleDateString()
                : '';
              return (
                <button
                  key={conv.conversationId}
                  type="button"
                  onClick={() => onSelect(conv.conversationId)}
                  className={`w-full p-3.5 text-left flex items-start gap-2.5 transition-colors ${
                    isSelected ? 'bg-[#FF3D8D]/15' : 'hover:bg-white/5'
                  }`}
                >
                  {conv.listingImageUrl ? (
                    <img
                      src={conv.listingImageUrl}
                      alt={conv.listingTitle}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0 mt-0.5"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">
                        {conv.visitorName || 'Visitor'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FF3D8D] text-white text-[10px] font-bold tabular-nums">
                            {unread}
                          </span>
                        )}
                        {updatedDate && (
                          <span className="text-[10px] font-mono text-[#B9B0C5]/70 tabular-nums">
                            {updatedDate}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-[#FF3D8D] truncate mt-0.5">
                      {conv.targetType === 'picture' ? 'Picture: ' : ''}
                      {conv.listingTitle || conv.listingId}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-xs text-[#B9B0C5] truncate">{conv.lastMessage}</p>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          conv.status === 'resolved'
                            ? 'text-emerald-400'
                            : conv.status === 'flagged'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {conv.status}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Conversation Thread & Moderation */}
      <div className="lg:col-span-8 bg-[#100D16] border border-white/10 rounded-xl overflow-hidden flex flex-col max-h-[640px]">
        {!active ? (
          <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#B9B0C5]">
            Select a visitor conversation to inspect the linked picture, reply, or moderate.
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-white/10 bg-[#171220] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {active.listingImageUrl && (
                  <img
                    src={active.listingImageUrl}
                    alt={active.listingTitle}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs text-[#FF3D8D] font-semibold truncate">
                    {active.targetType === 'picture' ? 'Asking about Picture: ' : 'Inquiry: '}
                    {active.listingTitle || active.listingId}
                  </p>
                  <p className="text-sm font-bold text-white truncate">
                    {active.visitorName || 'Visitor'}{' '}
                    {isVisitorBlocked && (
                      <span className="text-xs font-semibold text-rose-400 ml-1">(Blocked)</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleBlockVisitor(active)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                    isVisitorBlocked
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{isVisitorBlocked ? 'Unblock User' : 'Block User'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void handleSetStatus(
                      active,
                      active.status === 'flagged' ? 'open' : 'flagged'
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                    active.status === 'flagged'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-white/10 text-[#B9B0C5] hover:text-white'
                  }`}
                >
                  {active.status === 'flagged' ? (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Unflag</span>
                    </>
                  ) : (
                    <>
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report / Flag</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void handleSetStatus(
                      active,
                      active.status === 'resolved' ? 'open' : 'resolved'
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                    active.status === 'resolved'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {active.status === 'resolved' ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Resolve</span>
                    </>
                  )}
                </button>

                {confirmDeleteConvId === active.conversationId ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(active.conversationId)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteConvId(null)}
                      className="px-2 py-1.5 rounded-lg bg-white/10 text-xs text-[#B9B0C5]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteConvId(active.conversationId)}
                    aria-label="Delete conversation"
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(active.threadMessages || []).length === 0 ? (
                <p className="text-center text-xs text-[#B9B0C5] py-8">
                  No messages in this conversation.
                </p>
              ) : (
                (active.threadMessages || []).map((m) => {
                  const isAdminMsg = m.senderRole === 'admin';
                  return (
                    <div
                      key={m.messageId}
                      className={`group flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-start gap-2 max-w-[85%]">
                        {isAdminMsg && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteSingleMessage(m.messageId)}
                            title="Delete message"
                            aria-label="Delete message"
                            className="mt-2 p-1.5 rounded-lg text-[#B9B0C5]/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm space-y-2 ${
                            isAdminMsg
                              ? 'bg-[#FF3D8D] text-white rounded-br-sm'
                              : 'bg-[#1D1728] border border-white/10 text-white rounded-bl-sm'
                          }`}
                        >
                          <p
                            className={`text-[11px] font-semibold ${
                              isAdminMsg ? 'text-white/85' : 'text-[#FF3D8D]'
                            }`}
                          >
                            {m.senderName}
                          </p>
                          {m.imageUrl && (
                            <a
                              href={m.imageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block rounded-xl overflow-hidden border border-white/15"
                            >
                              <img
                                src={m.imageUrl}
                                alt="Attached picture"
                                referrerPolicy="no-referrer"
                                className="max-h-52 w-auto object-cover"
                              />
                            </a>
                          )}
                          {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                        </div>
                        {!isAdminMsg && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteSingleMessage(m.messageId)}
                            title="Delete message"
                            aria-label="Delete message"
                            className="mt-2 p-1.5 rounded-lg text-[#B9B0C5]/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-[#B9B0C5]/65 mt-1 px-1 tabular-nums">
                        {formatDate(m.createdAtIso)}
                      </span>
                    </div>
                  );
                })
              )}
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
                  <span className="text-xs text-emerald-400 truncate">Picture ready to send</span>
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

            <form
              onSubmit={handleReply}
              className="p-3 border-t border-white/10 bg-[#171220] flex items-center gap-2"
            >
              <ImageUploader
                label="Attach picture"
                authMode="admin"
                folder="/admin-replies"
                iconOnly
                onUploaded={setAttachedImageUrl}
              />
              <input
                type="text"
                maxLength={1500}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a private reply as Website Administrator..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF3D8D]"
              />
              <button
                type="submit"
                disabled={sending || (!text.trim() && !attachedImageUrl)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{sending ? 'Sending...' : 'Reply'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
