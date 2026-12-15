import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShieldCheck, UserPlus } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables } from '../../lib/supabase/database.types';
import { ROLE_LABELS, STAFF_ROLES, type AccountRole, type StaffRole } from '../../lib/supabase/staff';
import { Alert, Badge, Button, Card, SectionHeader, Toggle, errorMessage, formatDateTime, inputClass } from '../ui';

type ProfileRow = Tables<'profiles'>;

/** Escape ILIKE wildcards in user input. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const TeamTab: React.FC<{ currentUserId: string }> = ({ currentUserId }) => {
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  // Promote-a-reader search
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [readers, setReaders] = useState<ProfileRow[]>([]);
  const [promoteRole, setPromoteRole] = useState<Record<string, StaffRole>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await getSupabase()
      .from('profiles')
      .select('*')
      .in('role', STAFF_ROLES)
      .order('is_active', { ascending: false })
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
    setNotice('');
    setSavingId(row.id);
    const demoted = patch.role === 'reader';
    // Optimistic update (a demoted user leaves the staff list)
    setRows((rs) => (demoted ? rs.filter((r) => r.id !== row.id) : rs.map((r) => (r.id === row.id ? { ...r, ...patch } : r))));
    const { error: err } = await getSupabase().from('profiles').update(patch).eq('id', row.id);
    setSavingId(null);
    if (err) {
      setError(errorMessage(err));
      load();
    } else if (demoted) {
      setNotice(`${row.full_name || row.email} is now a reader.`);
    }
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = query.trim();
    setError('');
    setNotice('');
    if (term.length < 3) {
      setError('Type at least 3 characters of the email address.');
      return;
    }
    setSearching(true);
    const { data, error: err } = await getSupabase()
      .from('profiles')
      .select('*')
      .eq('role', 'reader')
      .ilike('email', `%${likeEscape(term)}%`)
      .order('created_at', { ascending: false })
      .limit(10);
    setSearching(false);
    setSearched(true);
    if (err) setError(errorMessage(err));
    else setReaders(data);
  };

  const promote = async (reader: ProfileRow) => {
    const role = promoteRole[reader.id] ?? 'editor';
    setError('');
    setNotice('');
    setSavingId(reader.id);
    const { error: err } = await getSupabase().from('profiles').update({ role, is_active: true }).eq('id', reader.id);
    setSavingId(null);
    if (err) {
      setError(errorMessage(err));
      return;
    }
    setReaders((rs) => rs.filter((r) => r.id !== reader.id));
    setNotice(`${reader.full_name || reader.email} is now ${ROLE_LABELS[role]}.`);
    load();
  };

  const inactiveCount = rows.filter((r) => !r.is_active).length;

  return (
    <div>
      <SectionHeader
        title="Team"
        subtitle={`Newsroom staff and their roles.${inactiveCount ? ` ${inactiveCount} deactivated.` : ''}`}
      />
      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}
      {notice && <div className="mb-3"><Alert tone="success">{notice}</Alert></div>}

      {/* Promote a reader */}
      <Card className="p-4 mb-5">
        <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#D90429]" /> Promote User to Staff
        </h3>
        <p className="text-xs text-gray-500 mt-0.5 mb-3">
          New staff first create a free reader account on the site. Find them by email, pick a role, and promote.
        </p>
        <form onSubmit={search} className="flex flex-col sm:flex-row gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="reader@example.com"
            aria-label="Search readers by email"
            className={`${inputClass} sm:flex-1`}
          />
          <Button type="submit" loading={searching} className="w-full sm:w-auto min-h-[44px] sm:min-h-0">
            {!searching && <Search className="w-3.5 h-3.5" />}
            Find Reader
          </Button>
        </form>

        {searched && !searching && readers.length === 0 && (
          <p className="text-xs text-gray-500 mt-3">No reader accounts match “{query.trim()}”.</p>
        )}
        {readers.length > 0 && (
          <ul className="mt-3 divide-y divide-gray-100 border border-gray-100 rounded-lg">
            {readers.map((r) => (
              <li key={r.id} className="p-3 flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 truncate">{r.full_name || 'Unnamed reader'}</p>
                  <p className="text-xs text-gray-500 truncate">{r.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={promoteRole[r.id] ?? 'editor'}
                    onChange={(e) => setPromoteRole((m) => ({ ...m, [r.id]: e.target.value as StaffRole }))}
                    className={`${inputClass} !py-1.5 sm:!text-xs flex-1 sm:!w-40`}
                    aria-label={`Staff role for ${r.email}`}
                  >
                    {STAFF_ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                  </select>
                  <Button type="button" onClick={() => promote(r)} loading={savingId === r.id} className="shrink-0">
                    Promote
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Staff list */}
      <Card className="divide-y divide-gray-100 overflow-hidden">
        {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading team…</p>}
        {!loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No staff yet.</p>}
        {rows.map((row) => {
          const isSelf = row.id === currentUserId;
          return (
            <div key={row.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-bold text-sm text-gray-900 truncate">{row.full_name || 'Unnamed'}</p>
                  {isSelf && <Badge tone="dark">You</Badge>}
                  {isSelf && (
                    <Badge
                      tone="blue"
                      title="Super Admin self-protection: you cannot demote or deactivate your own account. Ask another Super Admin to make changes."
                    >
                      <ShieldCheck className="w-2.5 h-2.5 mr-0.5" />
                      Self-Protected
                    </Badge>
                  )}
                  <Badge tone={row.is_active ? 'green' : 'amber'}>{row.is_active ? 'Active' : 'Deactivated'}</Badge>
                </div>
                <p className="text-xs text-gray-500 truncate">{row.email}</p>
                <p className="text-[11px] text-gray-400">Joined {formatDateTime(row.created_at)}</p>
              </div>
              <div className="flex items-center gap-4">
                <select
                  value={row.role}
                  disabled={isSelf || savingId === row.id}
                  onChange={(e) => {
                    const role = e.target.value as AccountRole;
                    if (role === 'reader' && !window.confirm(`Remove ${row.full_name || row.email} from staff? They keep a reader account.`)) return;
                    update(row, { role });
                  }}
                  className={`${inputClass} !py-1.5 sm:!text-xs flex-1 sm:!w-44`}
                  aria-label={`Role for ${row.email}`}
                  title={
                    isSelf
                      ? 'Self-protected: you cannot demote or change your own role. Ask another Super Admin.'
                      : undefined
                  }
                >
                  {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  <option value="reader">Reader (remove from staff)</option>
                </select>
                <Toggle
                  checked={row.is_active}
                  disabled={isSelf || savingId === row.id}
                  onChange={(v) => update(row, { is_active: v })}
                  label={row.is_active ? 'Active' : 'Inactive'}
                  title={
                    isSelf
                      ? 'Self-protected: you cannot deactivate your own account. Ask another Super Admin.'
                      : undefined
                  }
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
