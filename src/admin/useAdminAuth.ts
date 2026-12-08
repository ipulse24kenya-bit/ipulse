import { useCallback, useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase/client';
import { fetchActiveStaffProfile, type StaffProfile } from '../lib/supabase/staff';

export const PENDING_MESSAGE = 'Your account is pending approval from a Super Admin.';

export type AuthStatus = 'loading' | 'signed_out' | 'ready';

export interface AdminAuth {
  status: AuthStatus;
  profile: StaffProfile | null;
  /** Message shown on the sign-in screen (errors, pending approval, sign-up result). */
  notice: { tone: 'error' | 'success'; text: string } | null;
  signIn: (email: string, password: string) => Promise<void>;
  requestAccess: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useAdminAuth(): AdminAuth {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [notice, setNotice] = useState<AdminAuth['notice']>(null);

  /** Gate: only active staff profiles get in; anyone else is signed straight back out. */
  const admitUser = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      setStatus('signed_out');
      return;
    }
    try {
      const staff = await fetchActiveStaffProfile(userId);
      if (!staff) {
        await getSupabase().auth.signOut();
        setProfile(null);
        setNotice({ tone: 'error', text: PENDING_MESSAGE });
        setStatus('signed_out');
        return;
      }
      setProfile(staff);
      setStatus('ready');
    } catch (err) {
      console.error('[iPulse24 admin] profile check failed', err);
      await getSupabase().auth.signOut();
      setProfile(null);
      setNotice({ tone: 'error', text: 'Could not verify your staff account. Please try again.' });
      setStatus('signed_out');
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setNotice({ tone: 'error', text: 'Supabase is not configured (missing VITE_SUPABASE_* env vars).' });
      setStatus('signed_out');
      return;
    }
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => admitUser(data.session?.user.id));

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // Only react to sign-out here; sign-in is admitted explicitly by signIn().
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setStatus('signed_out');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [admitUser]);

  const signIn = async (email: string, password: string) => {
    setNotice(null);
    const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      const text = /email not confirmed/i.test(error.message)
        ? 'Please confirm your email address first (check your inbox), then sign in.'
        : /invalid login credentials/i.test(error.message)
          ? 'Incorrect email or password.'
          : error.message;
      setNotice({ tone: 'error', text });
      return;
    }
    await admitUser(data.user?.id);
  };

  const requestAccess = async (fullName: string, email: string, password: string) => {
    setNotice(null);
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/admin`,
      },
    });
    if (error) {
      setNotice({ tone: 'error', text: error.message });
      return;
    }
    // The DB trigger created an inactive profile. Never keep an unapproved session open.
    if (data.session) await getSupabase().auth.signOut();
    setNotice({
      tone: 'success',
      text: data.session
        ? `Request received. ${PENDING_MESSAGE}`
        : 'Request received. Confirm your email via the link we sent, then a Super Admin will approve your access.',
    });
  };

  const signOut = async () => {
    await getSupabase().auth.signOut();
    setProfile(null);
    setNotice(null);
    setStatus('signed_out');
  };

  const refreshProfile = async () => {
    const { data } = await getSupabase().auth.getSession();
    await admitUser(data.session?.user.id);
  };

  return { status, profile, notice, signIn, requestAccess, signOut, refreshProfile };
}
