import { useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase/client';
import { fetchActiveStaffProfile } from '../lib/supabase/staff';

/** True when the visitor has an active staff session (used to swap "Sign In" for "Dashboard"). */
export function useStaffSession(): boolean {
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const supabase = getSupabase();

    const check = async (userId: string | undefined) => {
      if (!userId) {
        if (!cancelled) setIsStaff(false);
        return;
      }
      try {
        const profile = await fetchActiveStaffProfile(userId);
        if (!cancelled) setIsStaff(Boolean(profile));
      } catch {
        if (!cancelled) setIsStaff(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => check(data.session?.user.id));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer: supabase-js recommends not awaiting other calls inside this callback.
      setTimeout(() => check(session?.user.id), 0);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return isStaff;
}
