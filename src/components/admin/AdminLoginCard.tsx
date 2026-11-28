import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (raw.includes('auth/popup-closed-by-user') || raw.includes('auth/cancelled-popup-request')) {
    return 'Google sign-in window was closed before completing login.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Please use "Sign In with Google" above with your authorized Google account.';
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/user-not-found') ||
    raw.includes('auth/wrong-password')
  ) {
    return 'Invalid email or password, or use "Sign In with Google" above if your account uses Google sign-in.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many failed attempts. Please wait a moment or sign in with Google.';
  }
  return err instanceof Error ? err.message : 'Unable to verify administrator credentials.';
}

export function AdminLoginCard() {
  const { firebaseUser, verifyingAdmin, loginWithGoogle, loginWithEmail, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setError(null);
    setLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-[#1D1728] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FF3D8D]/15 border border-[#FF3D8D]/30 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[#FF3D8D]" />
          </div>
          <h1 className="text-2xl font-extrabold font-display text-white">
            Private Administrator Portal
          </h1>
          <p className="text-xs text-[#B9B0C5] leading-relaxed">
            Restricted access. Sign in with the authorized Google account verified on the server to open your Admin Dashboard and Inbox.
          </p>
        </div>

        {verifyingAdmin && (
          <div className="p-3.5 rounded-xl bg-[#852DFF]/15 border border-[#852DFF]/35 text-xs text-white text-center">
            Verifying administrator authorization with server...
          </div>
        )}

        {firebaseUser && !verifyingAdmin && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 space-y-2 text-center">
            <p>
              The currently signed-in account is not authorized (or its email is not verified) for administrator access. Please sign out and select your authorized Google account.
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-1.5 rounded-lg bg-rose-500/20 text-white font-semibold"
            >
              Sign Out
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={loading || verifyingAdmin}
          onClick={handleGoogleSignIn}
          className="w-full py-3 px-4 rounded-xl bg-white hover:bg-white/95 text-[#100D16] text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 min-h-[46px]"
        >
          <ShieldCheck className="w-4 h-4 text-[#852DFF]" />
          <span>{loading || verifyingAdmin ? 'Verifying...' : 'Sign In with Google'}</span>
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-white/10" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-[#B9B0C5]/70">
            or password sign in
          </span>
          <div className="flex-1 border-t border-white/10" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
              Administrator Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter administrator email"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/40 focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9B0C5] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#100D16] border border-white/10 text-sm text-white placeholder:text-[#B9B0C5]/40 focus:outline-none focus:border-[#FF3D8D]"
            />
          </div>

          {error && <p className="text-xs text-rose-400 leading-relaxed">{error}</p>}

          <button
            type="submit"
            disabled={loading || verifyingAdmin}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] text-white text-sm font-bold hover:opacity-95 transition-opacity disabled:opacity-50 min-h-[46px]"
          >
            {loading || verifyingAdmin ? 'Signing In...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
