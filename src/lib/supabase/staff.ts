import { getSupabase } from './client';
import type { Tables } from './database.types';

export type StaffRole = 'super_admin' | 'editor' | 'ad_manager';
export const STAFF_ROLES: StaffRole[] = ['super_admin', 'editor', 'ad_manager'];

export type StaffProfile = Tables<'profiles'> & { role: StaffRole };

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  editor: 'Editor',
  ad_manager: 'Ad Manager',
};

/**
 * Reads the signed-in user's own profile (RLS allows a user to read their own row)
 * and returns it only if the account is active with a staff role.
 */
export async function fetchActiveStaffProfile(userId: string): Promise<StaffProfile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data || !data.is_active || !STAFF_ROLES.includes(data.role as StaffRole)) return null;
  return data as StaffProfile;
}
