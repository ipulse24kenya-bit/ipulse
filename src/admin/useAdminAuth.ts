import { useCallback, useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase/client';
import { authErrorMessage, fetchProfile, isActiveStaff, isStaffRole, type StaffProfile } from '../lib/supabase/staff';

export const DEACTIVATED_MESSAGE = 'Your staff account is deactivated. Ask a Super Admin to reactivate it.';

/**
 * - signed_out: no session → staff sign-in screen
 * - restricted: signed in, but not active staff (readers) → "Newsroom Access Restricted"
 * - ready:      active staff → CMS
 */
export type AuthStatus = 'loading' | 'signed_out' | 'restricted' | 'ready';

export interface AdminAuth {
  status: AuthStatus;
  profile: StaffProfile | null;
  /** Email of a signed-in user who isn't allowed in (for the restricted card). */
  restrictedEmail: string | null;
  /** Message shown on the sign-in screen. */
  notice: { tone: 'error' | 'success'; text: string } | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useAdminAuth(): AdminAuth {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [restrictedEmail, setRestrictedEmail] = useState<string | null>(null);
  const [notice, setNotice] = useState<AdminAuth['notice']>(null);

  /** Gate: active staff get in; any other signed-in account sees the restricted card. */
  const admitUser = useCallback(async (user: { id: string; email?: string } | null | undefined) => {
    if (!user) {
      setProfile(null);
      setRestrictedEmail(null);
      setStatus('signed_out');
      return;
    }
    try {
      const row = await fetchProfile(user.id);
      if (isActiveStaff(row)) {
        setProfile(row);
        setRestrictedEmail(null);
        setStatus('ready');
        return;
      }
      setProfile(null);
      setRestrictedEmail(row?.email ?? user.email ?? null);
      // A deactivated staff member gets a specific explanation on the restricted card.
      setNotice(row && isStaffRole(row.role) && !row.is_active ? { tone: 'error', text: DEACTIVATED_MESSAGE } : null);
      setStatus('restricted');
    } catch (err) {
      console.error('[iPulse24 admin] profile check failed', err);
      setProfile(null);
      setRestrictedEmail(null);
      setNotice({ tone: 'error', text: 'Could not verify your account. Please try again.' });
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
    supabase.auth.getSession().then(({ data }) => admitUser(data.session?.user));

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // Only react to sign-out here; sign-in is admitted explicitly by signIn().
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setRestrictedEmail(null);
        setStatus('signed_out');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [admitUser]);

  const signIn = async (email: string, password: string) => {
    setNotice(null);
    const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setNotice({ tone: 'error', text: authErrorMessage(error.message) });
      return;
    }
    await admitUser(data.user);
  };

  const signOut = async () => {
    await getSupabase().auth.signOut();
    setProfile(null);
    setRestrictedEmail(null);
    setNotice(null);
    setStatus('signed_out');
  };

  const refreshProfile = async () => {
    const { data } = await getSupabase().auth.getSession();
    await admitUser(data.session?.user);
  };

  return { status, profile, restrictedEmail, notice, signIn, signOut, refreshProfile };
}
