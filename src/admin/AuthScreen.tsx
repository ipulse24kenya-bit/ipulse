import React, { useState } from 'react';
import { Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { navigate } from '../lib/router';
import { Alert, Button, Field, inputClass } from './ui';
import type { AdminAuth } from './useAdminAuth';

export const AuthScreen: React.FC<{ auth: AdminAuth }> = ({ auth }) => {
  const [mode, setMode] = useState<'signin' | 'request'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setLocalError('Enter a valid email address.');
    if (mode === 'request') {
      if (fullName.trim().length < 2) return setLocalError('Enter your full name.');
      if (password.length < 8) return setLocalError('Use a password of at least 8 characters.');
    } else if (!password) {
      return setLocalError('Enter your password.');
    }

    setBusy(true);
    try {
      if (mode === 'signin') await auth.signIn(email, password);
      else {
        await auth.requestAccess(fullName, email, password);
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-baseline justify-center mb-6 select-none">
          <span className="font-serif text-4xl font-extrabold tracking-tight text-[#D90429]">ipulse</span>
          <span className="font-sans text-lg font-black text-white ml-0.5">24</span>
          <span className="ml-2 text-[11px] font-bold uppercase tracking-widest text-gray-400">Newsroom</span>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="grid grid-cols-2 text-xs font-bold border-b border-gray-200">
            {(['signin', 'request'] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setLocalError('');
                }}
                className={`py-3 transition-colors ${
                  mode === m ? 'text-[#D90429] border-b-2 border-[#D90429] bg-white' : 'text-gray-500 bg-gray-50 hover:text-gray-800'
                }`}
              >
                {m === 'signin' ? 'Staff Sign In' : 'Request Staff Access'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} noValidate className="p-5 space-y-3.5">
            {mode === 'request' && (
              <Field label="Full name">
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} autoComplete="name" />
              </Field>
            )}
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="email" />
            </Field>
            <Field label="Password" hint={mode === 'request' ? 'At least 8 characters.' : undefined}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
            </Field>

            {localError && <Alert tone="error">{localError}</Alert>}
            {!localError && auth.notice && <Alert tone={auth.notice.tone}>{auth.notice.text}</Alert>}

            <Button type="submit" loading={busy} className="w-full py-2.5">
              {!busy && (mode === 'signin' ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />)}
              {mode === 'signin' ? 'Sign In' : 'Request Access'}
            </Button>

            {mode === 'request' && (
              <p className="text-[11px] text-gray-500 leading-relaxed">
                New accounts stay inactive until a Super Admin approves them and assigns a role.
              </p>
            )}
          </form>
        </div>

        <button
          onClick={() => navigate('/')}
          className="mt-5 mx-auto flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to iPulse24
        </button>
      </div>
    </div>
  );
};
