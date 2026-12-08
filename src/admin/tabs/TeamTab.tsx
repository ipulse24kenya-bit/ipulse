import React, { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables } from '../../lib/supabase/database.types';
import { ROLE_LABELS, STAFF_ROLES, type StaffRole } from '../../lib/supabase/staff';
import { Alert, Badge, Card, SectionHeader, Toggle, errorMessage, formatDateTime, inputClass } from '../ui';

type ProfileRow = Tables<'profiles'>;

export const TeamTab: React.FC<{ currentUserId: string }> = ({ currentUserId }) => {
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await getSupabase()
      .from('profiles')
      .select('*')
      .order('is_active', { ascending: true }) // pending requests first
      .order('created_at', { ascending: false });
    if (err) setError(errorMessage(err));
    else setRows(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (row: ProfileRow, patch: Partial<Pick<ProfileRow, 'role' | 'is_active'>>) => {
    if (row.id === currentUserId) return; // also enforced by a DB trigger
    setError('');
    setSavingId(row.id);
    // Optimistic update
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
    const { error: err } = await getSupabase().from('profiles').update(patch).eq('id', row.id);
    setSavingId(null);
    if (err) {
      setError(errorMessage(err));
      load();
    }
  };

  const pendingCount = rows.filter((r) => !r.is_active).length;

  return (
    <div>
      <SectionHeader
        title="Team"
        subtitle={`Activate staff requests and assign roles.${pendingCount ? ` ${pendingCount} awaiting approval.` : ''}`}
      />
      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}

      <Card className="divide-y divide-gray-100 overflow-hidden">
        {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading team…</p>}
        {rows.map((row) => {
          const isSelf = row.id === currentUserId;
          return (
            <div key={row.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-bold text-sm text-gray-900 truncate">{row.full_name || 'Unnamed'}</p>
                  {isSelf && <Badge tone="dark">You</Badge>}
                  <Badge tone={row.is_active ? 'green' : 'amber'}>{row.is_active ? 'Active' : 'Pending'}</Badge>
                </div>
                <p className="text-xs text-gray-500 truncate">{row.email}</p>
                <p className="text-[11px] text-gray-400">Joined {formatDateTime(row.created_at)}</p>
              </div>
              <div className="flex items-center gap-4">
                <select
                  value={row.role}
                  disabled={isSelf || savingId === row.id}
                  onChange={(e) => update(row, { role: e.target.value as StaffRole })}
                  className={`${inputClass} !py-1.5 !text-xs !w-40`}
                  aria-label={`Role for ${row.email}`}
                  title={isSelf ? 'You cannot change your own role' : undefined}
                >
                  {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
                <Toggle
                  checked={row.is_active}
                  disabled={isSelf || savingId === row.id}
                  onChange={(v) => update(row, { is_active: v })}
                  label={row.is_active ? 'Active' : 'Inactive'}
                />
              </div>
            </div>
          );
        })}
      </Card>
      <p className="text-[11px] text-gray-400 mt-3">
        You can’t change your own role or deactivate yourself — ask another Super Admin.
      </p>
    </div>
  );
};
