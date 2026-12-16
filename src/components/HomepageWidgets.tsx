import React, { useEffect, useState } from 'react';
import { Cloud, CloudLightning, CloudRain, CloudSun, MapPin, Sun, Vote } from 'lucide-react';
import type { SiteSettings } from '../lib/siteSettings';

const CITIES = [
  { name: 'Nairobi', lat: -1.2921, lon: 36.8219 },
  { name: 'Mombasa', lat: -4.0435, lon: 39.6682 },
  { name: 'Kisumu', lat: -0.0917, lon: 34.768 },
  { name: 'Nakuru', lat: -0.3031, lon: 36.08 },
  { name: 'Eldoret', lat: 0.5143, lon: 35.2698 },
] as const;

type CityName = (typeof CITIES)[number]['name'];

interface WeatherData {
  currentTemp: number;
  currentCode: number;
  days: { date: string; code: number; max: number; min: number }[];
}

const WEATHER_TTL_MS = 30 * 60 * 1000;

function weatherInfo(code: number): { label: string; Icon: React.FC<{ className?: string }> } {
  if (code === 0) return { label: 'Clear Sky', Icon: Sun };
  if (code <= 2) return { label: 'Partly Cloudy', Icon: CloudSun };
  if (code === 3 || code === 45 || code === 48) return { label: 'Cloudy', Icon: Cloud };
  if (code >= 95) return { label: 'Thunderstorm', Icon: CloudLightning };
  if (code >= 51) return { label: 'Rain / Showers', Icon: CloudRain };
  return { label: 'Fair', Icon: CloudSun };
}

function shortWeekday(iso: string): string {
  const d = new Date(`${iso}T12:00:00+03:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-KE', { weekday: 'short' });
}

const WeatherWidget: React.FC = () => {
  const [city, setCity] = useState<CityName>('Nairobi');
  const [data, setData] = useState<WeatherData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const spec = CITIES.find((c) => c.name === city) ?? CITIES[0];
    const cacheKey = `ipulse24_weather_${city}`;

    try {
      const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(cacheKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; data: WeatherData };
        if (Date.now() - parsed.ts < WEATHER_TTL_MS && parsed.data) {
          setFailed(false);
          setData(parsed.data);
          return;
        }
      }
    } catch {
      /* ignore cache errors */
    }

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${spec.lat}&longitude=${spec.lon}` +
      `&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=Africa%2FNairobi&forecast_days=4`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('weather_http'))))
      .then((json) => {
        if (cancelled) return;
        const currentTemp = Math.round(Number(json?.current?.temperature_2m));
        const currentCode = Number(json?.current?.weather_code ?? 1);
        const times: string[] = Array.isArray(json?.daily?.time) ? json.daily.time : [];
        const codes: number[] = Array.isArray(json?.daily?.weather_code) ? json.daily.weather_code : [];
        const maxes: number[] = Array.isArray(json?.daily?.temperature_2m_max) ? json.daily.temperature_2m_max : [];
        const mins: number[] = Array.isArray(json?.daily?.temperature_2m_min) ? json.daily.temperature_2m_min : [];

        if (!Number.isFinite(currentTemp) || times.length < 2) {
          setFailed(true);
          return;
        }

        const parsed: WeatherData = {
          currentTemp,
          currentCode,
          days: times.slice(1, 4).map((date, idx) => ({
            date,
            code: Number(codes[idx + 1] ?? 1),
            max: Math.round(Number(maxes[idx + 1] ?? currentTemp)),
            min: Math.round(Number(mins[idx + 1] ?? currentTemp)),
          })),
        };
        setFailed(false);
        setData(parsed);
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: parsed }));
          }
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [city]);

  if (failed || !data) return null;

  const current = weatherInfo(data.currentCode);
  const CurrentIcon = current.Icon;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <CurrentIcon className="w-4 h-4" />
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">Kenya Weather Outlook</p>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-gray-400" />
              <span>{city} • {current.label}</span>
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="font-serif text-2xl sm:text-3xl font-black text-gray-900">
            {data.currentTemp}°C
          </span>
        </div>
      </div>

      {/* City switcher */}
      <div className="flex flex-wrap gap-1.5">
        {CITIES.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setCity(c.name)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
              city === c.name
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* 3-day outlook */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
        {data.days.map((day) => {
          const info = weatherInfo(day.code);
          const DayIcon = info.Icon;
          return (
            <div key={day.date} className="rounded-xl bg-gray-50 px-2.5 py-2 flex items-center justify-between gap-1">
              <div>
                <p className="text-[11px] font-bold text-gray-700">{shortWeekday(day.date)}</p>
                <p className="text-[11px] text-gray-500">
                  <strong className="text-gray-900">{day.max}°</strong> / {day.min}°
                </p>
              </div>
              <DayIcon className="w-4 h-4 text-sky-600 shrink-0" />
            </div>
          );
        })}
      </div>
    </div>
  );
};

function computeCountdown(targetIso: string) {
  const targetMs = new Date(targetIso).getTime();
  const diff = Math.max(0, (Number.isFinite(targetMs) ? targetMs : Date.now()) - Date.now());
  const totalMinutes = Math.floor(diff / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes, reached: diff <= 0 };
}

const ElectionsCountdownWidget: React.FC<{ targetDate: string }> = ({ targetDate }) => {
  const [tick, setTick] = useState(() => computeCountdown(targetDate));

  useEffect(() => {
    setTick(computeCountdown(targetDate));
    const timer = window.setInterval(() => setTick(computeCountdown(targetDate)), 30_000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  return (
    <div className="bg-gradient-to-br from-gray-950 via-slate-900 to-gray-900 text-white rounded-2xl border border-gray-800 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#D90429]/20 border border-[#D90429]/40 text-red-400 flex items-center justify-center shrink-0">
            <Vote className="w-4 h-4" />
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-red-400">
              Kenya 2027 General Elections
            </p>
            <h3 className="font-serif font-bold text-sm sm:text-base text-white">
              Countdown to Election Day
            </h3>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-gray-300 shrink-0">
          10 Aug 2027
        </span>
      </div>

      {tick.reached ? (
        <p className="text-sm font-bold text-emerald-400">Election Day is here — follow live iPulse24 coverage.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
            <span className="font-serif text-2xl sm:text-3xl font-black text-white block leading-none">
              {tick.days}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mt-1 block">Days</span>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
            <span className="font-serif text-2xl sm:text-3xl font-black text-white block leading-none">
              {String(tick.hours).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mt-1 block">Hours</span>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
            <span className="font-serif text-2xl sm:text-3xl font-black text-red-400 block leading-none">
              {String(tick.minutes).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mt-1 block">Minutes</span>
          </div>
        </div>
      )}

      <p className="text-[11px] text-gray-400">
        Updating minute-by-minute • Track county races, coalitions, and IEBC timelines on iPulse24.
      </p>
    </div>
  );
};

export const HomepageWidgets: React.FC<{ settings: SiteSettings }> = ({ settings }) => {
  if (!settings.showWeatherWidget && !settings.showElectionsCountdown) return null;

  const both = settings.showWeatherWidget && settings.showElectionsCountdown;

  return (
    <section aria-label="Kenya weather and elections countdown" className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-4">
      <div className={`grid grid-cols-1 ${both ? 'lg:grid-cols-2' : ''} gap-4`}>
        {settings.showWeatherWidget && <WeatherWidget />}
        {settings.showElectionsCountdown && <ElectionsCountdownWidget targetDate={settings.electionsTargetDate} />}
      </div>
    </section>
  );
};
