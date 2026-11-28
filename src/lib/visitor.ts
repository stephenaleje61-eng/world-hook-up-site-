import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

const VISITOR_KEY_STORAGE = 'whfc_visitor_key_v1';
const VISITOR_NAME_STORAGE = 'whfc_visitor_name_v1';
const VISITOR_CONVS_STORAGE = 'whfc_visitor_convs_v1';
const CONVS_UPDATED_EVENT = 'whfc:convs-updated';

function generateHex128(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateVisitorKey(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY_STORAGE);
    if (existing && /^[a-f0-9]{32}$/.test(existing)) {
      return existing;
    }
    const created = generateHex128();
    window.localStorage.setItem(VISITOR_KEY_STORAGE, created);
    return created;
  } catch {
    return generateHex128();
  }
}

export function getVisitorDocId(): string {
  return `vis_${getOrCreateVisitorKey()}`;
}

export function buildInquiryConversationId(visitorKey: string, targetId: string): string {
  const cleanTarget = targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'general';
  return `inq_${visitorKey}_${cleanTarget}`;
}

export function getSavedVisitorName(): string {
  try {
    return window.localStorage.getItem(VISITOR_NAME_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveVisitorName(name: string): void {
  try {
    window.localStorage.setItem(VISITOR_NAME_STORAGE, name.trim().slice(0, 80));
  } catch {
    // ignore storage errors
  }
}

export function getSavedVisitorConversationIds(): string[] {
  try {
    const raw = window.localStorage.getItem(VISITOR_CONVS_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string =>
        typeof id === 'string' && /^inq_[a-f0-9]{32}_[a-zA-Z0-9_-]+$/.test(id)
    );
  } catch {
    return [];
  }
}

export function rememberVisitorConversationId(convId: string): void {
  if (!/^inq_[a-f0-9]{32}_[a-zA-Z0-9_-]+$/.test(convId)) return;
  try {
    const existing = getSavedVisitorConversationIds();
    const next = [convId, ...existing.filter((id) => id !== convId)].slice(0, 50);
    window.localStorage.setItem(VISITOR_CONVS_STORAGE, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CONVS_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function subscribeVisitorConversationsChanged(callback: () => void): () => void {
  const handler = () => callback();
  window.addEventListener(CONVS_UPDATED_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CONVS_UPDATED_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export async function recordVisitorActivity(viewName: string, incrementVisit = false): Promise<void> {
  const visitorId = getVisitorDocId();
  const cleanName = (getSavedVisitorName() || 'Visitor').slice(0, 80);
  const cleanView = viewName.slice(0, 40) || 'home';
  const ref = doc(db, 'visitors', visitorId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        visitorId,
        visitorName: cleanName,
        lastView: cleanView,
        visitCount: 1,
        isBlocked: false,
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
    } else {
      const prevCount = Number(snap.data()?.visitCount || 1);
      await updateDoc(ref, {
        visitorName: cleanName,
        lastView: cleanView,
        visitCount: incrementVisit ? Math.min(prevCount + 1, 1000000) : prevCount,
        lastActiveAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking analytics sync
  }
}
