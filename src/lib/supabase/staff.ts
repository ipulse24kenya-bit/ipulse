import { getSupabase } from './client';
import type { Tables } from './database.types';

export type StaffRole = 'super_admin' | 'editor' | 'ad_manager';
export type AccountRole = StaffRole | 'reader';
export const STAFF_ROLES: StaffRole[] = ['super_admin', 'editor', 'ad_manager'];

export type Profile = Tables<'profiles'>;
export type StaffProfile = Profile & { role: StaffRole };

export const ROLE_LABELS: Record<AccountRole, string> = {
  super_admin: 'Super Admin',
  editor: 'Editor',
  ad_manager: 'Ad Manager',
  reader: 'Reader',
};

export const isStaffRole = (role: string | null | undefined): role is StaffRole =>
  STAFF_ROLES.includes(role as StaffRole);

/** Active account with a staff role. */
export const isActiveStaff = (profile: Profile | null | undefined): profile is StaffProfile =>
  Boolean(profile && profile.is_active && isStaffRole(profile.role));

/** The signed-in user's own profile row (RLS lets a user read their own row). */
export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Returns the profile only if the account is active with a staff role. */
export async function fetchActiveStaffProfile(userId: string): Promise<StaffProfile | null> {
  const profile = await fetchProfile(userId);
  return isActiveStaff(profile) ? profile : null;
}

/** Friendly copy for Supabase auth errors. */
export function authErrorMessage(message: string): string {
  if (/email not confirmed/i.test(message)) return 'Please confirm your email address first (check your inbox), then sign in.';
  if (/invalid login credentials/i.test(message)) return 'Incorrect email or password.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists. Try signing in instead.';
  return message;
}
