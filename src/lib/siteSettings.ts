import { getSupabase } from './supabase/client';

export interface SiteSettings {
  showWeatherWidget: boolean;
  showElectionsCountdown: boolean;
  electionsTargetDate: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  showWeatherWidget: true,
  showElectionsCountdown: true,
  electionsTargetDate: '2027-08-10T06:00:00+03:00',
};

export type SiteSettingKey = 'show_weather_widget' | 'show_elections_countdown' | 'elections_target_date';

/**
 * Fetches toggleable homepage widget settings from `public.site_settings`.
 * Defaults gracefully to ON if migration 009 hasn't been applied yet.
 */
export async function fetchSiteSettings(): Promise<{ settings: SiteSettings; tableMissing: boolean }> {
  try {
    const { data, error } = await getSupabase().from('site_settings').select('key, value');
    if (error) {
      const msg = `${error.code ?? ''} ${error.message ?? ''}`;
      const missing =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        /does not exist|schema cache|could not find the table/i.test(msg);
      return { settings: DEFAULT_SITE_SETTINGS, tableMissing: missing };
    }
    const map = new Map((data ?? []).map((r) => [r.key, r.value]));
    return {
      tableMissing: false,
      settings: {
        showWeatherWidget: map.get('show_weather_widget') !== 'false',
        showElectionsCountdown: map.get('show_elections_countdown') !== 'false',
        electionsTargetDate: map.get('elections_target_date') || DEFAULT_SITE_SETTINGS.electionsTargetDate,
      },
    };
  } catch {
    return { settings: DEFAULT_SITE_SETTINGS, tableMissing: true };
  }
}

export async function saveSiteSetting(key: SiteSettingKey, value: string): Promise<void> {
  const { error } = await getSupabase()
    .from('site_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}
