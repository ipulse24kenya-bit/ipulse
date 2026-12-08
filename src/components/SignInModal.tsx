import React, { useEffect, useState } from 'react';
import { Lock, Mail, User as UserIcon, CheckCircle2, ShieldCheck, Loader2 } from 'lucide-react';
import { ModalShell } from './ModalShell';
import { isActiveStaff } from '../lib/supabase/staff';
import type { Account } from '../hooks/useAccount';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: Account;
  /** Called after an active staff member signs in (→ /admin). */
  onStaffSignedIn: () => void;
  /** Optional context line, e.g. "Sign in to save stories". */
  reason?: string;
}

type Mode = 'signin' | 'signup';

const fieldClass =
  'w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent';

export const SignInModal: React.FC<SignInModalProps> = ({ isOpen, onClose, account, onStaffSignedIn, reason }) => {
  const [mode, setMode] = useState<Mode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmSent, setConfirmSent] = useState(false);

  // Fresh form each time the modal opens.
  useEffect(() => {
    if (isOpen) {
      setError('');
      setConfirmSent(false);
      setPassword('');
      setBusy(false);
    }
  }, [isOpen]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
    setConfirmSent(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError('Enter a valid email address.');
    if (mode === 'signup') {
      if (fullName.trim().length < 2) return setError('Enter your full name.');
      if (password.length < 8) return setError('Use a password of at least 8 characters.');
    } else if (!password) {
      return setError('Enter your password.');
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await account.signIn(email, password);
        if (!res.ok) return setError(res.error);
        setPassword('');
        onClose();
        if (isActiveStaff(res.profile)) onStaffSignedIn();
      } else {
        const res = await account.signUp(fullName, email, password);
        if (!res.ok) return setError(res.error);
        setPassword('');
        if (res.needsConfirmation) setConfirmSent(true);
        else onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      label={mode === 'signin' ? 'Sign in to iPulse24' : 'Create an iPulse24 account'}
      maxWidth="max-w-md"
      header={
        <div className="inline-flex items-baseline select-none">
          <span className="font-serif text-2xl font-extrabold text-[#D90429]">ipulse</span>
          <span className="font-sans text-xs font-black text-gray-900 ml-0.5">24</span>
        </div>
      }
    >
      <div className="grid grid-cols-2 text-sm font-bold border-b border-gray-200">
        {(['signin', 'signup'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchMode(m)}
            className={`min-h-[44px] transition-colors ${
              mode === m ? 'text-[#D90429] border-b-2 border-[#D90429] bg-white' : 'text-gray-500 bg-gray-50 hover:text-gray-800'
            }`}
          >
            {m === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        ))}
      </div>

      <div className="p-5 sm:p-6">
        <p className="text-xs text-gray-500 mb-4 text-center">
          {reason ?? 'Save stories, get breaking news alerts, and personalize your Kenya & Global feed.'}
        </p>

        {confirmSent ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="font-bold text-gray-900">Check your inbox</h4>
            <p className="text-sm text-gray-600">
              We sent a confirmation link to <span className="font-semibold">{email.trim()}</span>. Confirm it, then sign in.
            </p>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="mt-3 w-full min-h-[44px] bg-gray-900 hover:bg-black text-white font-bold rounded-lg text-sm"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3.5">
            {mode === 'signup' && (
              <label className="block">
                <span className="block text-xs font-bold text-gray-700 uppercase mb-1">Full name</span>
                <span className="relative block">
                  <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" className={fieldClass} placeholder="Jane Wanjiku" />
                </span>
              </label>
            )}
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 uppercase mb-1">Email address</span>
              <span className="relative block">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={fieldClass} placeholder="name@example.com" />
              </span>
            </label>
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 uppercase mb-1">Password</span>
              <span className="relative block">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  className={fieldClass}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                />
              </span>
            </label>

            {error && (
              <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] bg-[#D90429] hover:bg-[#b50322] disabled:opacity-70 text-white font-bold rounded-lg text-sm tracking-wider uppercase transition-colors shadow-sm inline-flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'signin' ? 'Sign In' : 'Create Free Account'}
            </button>

            <div className="text-[11px] text-gray-500 text-center flex items-center justify-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-gray-400" />
              <span>Free reader membership • Zero spam policy</span>
            </div>
          </form>
        )}
      </div>
    </ModalShell>
  );
};
