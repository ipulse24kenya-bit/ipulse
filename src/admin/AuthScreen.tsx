import React, { useState } from 'react';
import { Lock, ArrowLeft, Info } from 'lucide-react';
import { navigate } from '../lib/router';
import { Alert, Button, Field, inputClass } from './ui';
import type { AdminAuth } from './useAdminAuth';

export const AuthScreen: React.FC<{ auth: AdminAuth }> = ({ auth }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setLocalError('Enter a valid email address.');
    if (!password) return setLocalError('Enter your password.');

    setBusy(true);
    try {
      await auth.signIn(email, password);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-gray-950 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-baseline justify-center mb-6 select-none">
          <span className="font-serif text-4xl font-extrabold tracking-tight text-[#D90429]">ipulse</span>
          <span className="font-sans text-lg font-black text-white ml-0.5">24</span>
          <span className="ml-2 text-[11px] font-bold uppercase tracking-widest text-gray-400">Newsroom</span>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="py-3 text-center text-sm font-bold text-[#D90429] border-b-2 border-[#D90429]">Staff Sign In</div>

          <form onSubmit={submit} noValidate className="p-5 space-y-3.5">
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="email" />
            </Field>
            <Field label="Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                autoComplete="current-password"
              />
            </Field>

            {localError && <Alert tone="error">{localError}</Alert>}
            {!localError && auth.notice && <Alert tone={auth.notice.tone}>{auth.notice.text}</Alert>}

            <Button type="submit" loading={busy} className="w-full py-2.5 min-h-[44px]">
              {!busy && <Lock className="w-3.5 h-3.5" />}
              Sign In
            </Button>

            <p className="flex gap-2 text-[11px] text-gray-500 leading-relaxed bg-gray-50 border border-gray-200 rounded-lg p-2.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gray-400" />
              <span>
                New staff: create a regular reader account on iPulse24 (Sign In → Create Account), then ask a Super Admin
                to upgrade you to a staff role.
              </span>
            </p>
          </form>
        </div>

        <button
          onClick={() => navigate('/')}
          className="mt-5 mx-auto min-h-[44px] flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to iPulse24
        </button>
      </div>
    </div>
  );
};
