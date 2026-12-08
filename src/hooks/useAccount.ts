import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase/client';
import { authErrorMessage, fetchProfile, isActiveStaff, type Profile } from '../lib/supabase/staff';

export type AccountStatus = 'loading' | 'signed_out' | 'signed_in';

export type SignInResult = { ok: true; profile: Profile | null } | { ok: false; error: string };
export type SignUpResult = { ok: true; needsConfirmation: boolean } | { ok: false; error: string };

export interface Account {
  status: AccountStatus;
  user: User | null;
  profile: Profile | null;
  /** Active super_admin / editor / ad_manager. */
  isStaff: boolean;
  /** Short display name: first name, else the part of the email before "@". */
  displayName: string;
  initials: string;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signUp: (fullName: string, email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  setNewsletterOptIn: (value: boolean) => Promise<void>;
}

function nameParts(profile: Profile | null, user: User | null) {
  const full = profile?.full_name?.trim() || '';
  const fallback = (profile?.email || user?.email || '').split('@')[0];
  const displayName = full.split(/\s+/)[0] || fallback || 'Account';
  const words = full ? full.split(/\s+/) : [fallback];
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
  return { displayName, initials };
}

/** Public-site session + profile (readers and staff share one sign-in). */
export function useAccount(): Account {
  const [status, setStatus] = useState<AccountStatus>(isSupabaseConfigured ? 'loading' : 'signed_out');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const load = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
      setStatus('signed_out');
      return null;
    }
    let row: Profile | null = null;
    try {
      row = await fetchProfile(nextUser.id);
    } catch (err) {
      console.error('[iPulse24] Could not load profile', err);
    }
    setProfile(row);
    setStatus('signed_in');
    return row;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) load(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
      // Defer: supabase-js recommends not awaiting other calls inside this callback.
      setTimeout(() => {
        if (!cancelled) load(session?.user ?? null);
      }, 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [load]);

  const signIn = async (email: string, password: string): Promise<SignInResult> => {
    const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: authErrorMessage(error.message) };
    const row = await load(data.user);
    return { ok: true, profile: row };
  };

  const signUp = async (fullName: string, email: string, password: string): Promise<SignUpResult> => {
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) return { ok: false, error: authErrorMessage(error.message) };
    // Supabase returns a user with no identities when the email is already registered.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return { ok: false, error: authErrorMessage('already registered') };
    }
    if (data.session) {
      await load(data.user);
      return { ok: true, needsConfirmation: false };
    }
    return { ok: true, needsConfirmation: true };
  };

  const signOut = async () => {
    await getSupabase().auth.signOut();
    setUser(null);
    setProfile(null);
    setStatus('signed_out');
  };

  const setNewsletterOptIn = async (value: boolean) => {
    if (!profile) return;
    const previous = profile.newsletter_opt_in;
    setProfile({ ...profile, newsletter_opt_in: value });
    const { error } = await getSupabase().from('profiles').update({ newsletter_opt_in: value }).eq('id', profile.id);
    if (error) {
      console.error('[iPulse24] Could not update alerts preference', error);
      setProfile((p) => (p ? { ...p, newsletter_opt_in: previous } : p));
    }
  };

  const { displayName, initials } = nameParts(profile, user);

  return {
    status,
    user,
    profile,
    isStaff: isActiveStaff(profile),
    displayName,
    initials,
    signIn,
    signUp,
    signOut,
    setNewsletterOptIn,
  };
}
