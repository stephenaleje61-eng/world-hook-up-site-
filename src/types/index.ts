import type { Timestamp } from 'firebase/firestore';

export type ListingStatus = 'available' | 'busy' | 'expired' | 'suspended';

export interface AvailabilityListing {
  listingId: string;
  title: string;
  displayName: string;
  age: number;
  gender: string;
  country: string;
  region: string;
  city: string;
  description: string;
  imageUrl: string;
  additionalImages: string[];
  contactType: string;
  consentConfirmed: boolean;
  status: ListingStatus;
  adminId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type PostStatus = 'published' | 'unpublished';

export interface PicturePost {
  postId: string;
  title: string;
  userId: string;
  userName: string;
  imageUrl: string;
  caption: string;
  country: string;
  region?: string;
  city?: string;
  category: string;
  status: PostStatus;
  likesCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface VisitorRecord {
  visitorId: string;
  visitorName: string;
  lastView: string;
  visitCount: number;
  isBlocked: boolean;
  createdAt: Timestamp;
  lastActiveAt: Timestamp;
}

export type ThreadSenderRole = 'visitor' | 'admin';

export interface ThreadMessage {
  messageId: string;
  senderRole: ThreadSenderRole;
  senderName: string;
  text: string;
  imageUrl?: string;
  createdAtIso: string;
}

export type ConversationStatus = 'open' | 'resolved' | 'flagged';
export type ConversationTargetType = 'picture' | 'listing' | 'general';

export interface Conversation {
  conversationId: string;
  type: 'admin_inquiry';
  targetType: ConversationTargetType;
  visitorId: string;
  visitorName: string;
  listingId: string;
  listingTitle: string;
  listingImageUrl?: string;
  status: ConversationStatus;
  flagReason?: string;
  lastMessage: string;
  lastSenderRole: ThreadSenderRole;
  unreadByAdmin: number;
  unreadByVisitor: number;
  threadMessages: ThreadMessage[];
  lastMessageAt: Timestamp;
  createdAt: Timestamp;
}

export interface ChatMessage {
  messageId: string;
  conversationId: string;
  visitorId: string;
  postId?: string;
  postTitle?: string;
  senderRole: ThreadSenderRole;
  senderName: string;
  text: string;
  imageUrl?: string;
  createdAt: Timestamp;
}

export interface AdminNotification {
  notificationId: string;
  recipientRole: 'admin';
  type: 'new_message' | 'new_conversation';
  conversationId: string;
  visitorId: string;
  visitorName: string;
  postTitle: string;
  preview: string;
  isRead: boolean;
  createdAt: Timestamp;
}

export type AnnouncementStatus = 'published' | 'draft' | 'archived';

export interface Announcement {
  announcementId: string;
  title: string;
  message: string;
  imageUrl?: string;
  adminId: string;
  status: AnnouncementStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  moderationNotice?: string;
  updatedAt: Timestamp;
}

export type AppView =
  | 'home'
  | 'available'
  | 'pictures'
  | 'messages'
  | 'admin'
  | 'privacy'
  | 'terms';

export type AdminTab =
  | 'overview'
  | 'pictures'
  | 'manage-people'
  | 'add-listing'
  | 'messages'
  | 'announcements'
  | 'settings';
