import { useEffect, useState } from 'react';
import { FiCloud, FiSun } from 'react-icons/fi';

const WMO_LABELS = {
  0: 'Clear Sky',
  1: 'Mainly Clear',
  2: 'Partly Cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Misty',
  51: 'Light Drizzle',
  53: 'Drizzle',
  61: 'Light Rain',
  63: 'Moderate Rain',
  65: 'Heavy Rain',
  80: 'Rain Showers',
  95: 'Thunderstorm',
};

const LiveStatusClock = () => {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchWeather = async () => {
      try {
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=16.5062&longitude=80.648&current=temperature_2m,weather_code'
        );
        if (!res.ok) return;
        const data = await res.json();
        const temp = data?.current?.temperature_2m;
        const code = data?.current?.weather_code;
        if (active && temp !== undefined && temp !== null) {
          setWeather({
            temp: Math.round(Number(temp)),
            label: WMO_LABELS[code] || 'Clear',
            isClear: code === 0 || code === 1,
          });
        }
      } catch {
        // Offline / blocked network: omit live weather rather than showing fake numbers
      }
    };

    fetchWeather();
    const refresh = setInterval(fetchWeather, 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(refresh);
    };
  }, []);

  const dateText = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const timeText = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <div className="hidden md:flex items-center gap-3">
      <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-gray-200/90 shadow-xs text-xs font-medium text-gray-700">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 tracking-wide">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          LIVE
        </span>
        <span className="h-3.5 w-px bg-gray-200" />
        <span className="text-gray-700">{dateText}</span>
        <span className="h-3.5 w-px bg-gray-200" />
        <span className="font-mono font-semibold text-gray-900 tabular-nums">{timeText}</span>
      </div>

      {weather && (
        <div
          title="Live Vijayawada Weather (Open-Meteo)"
          className="hidden xl:flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-50/60 border border-amber-100 text-xs"
        >
          {weather.isClear ? (
            <FiSun className="h-4 w-4 text-amber-500 shrink-0" />
          ) : (
            <FiCloud className="h-4 w-4 text-amber-500 shrink-0" />
          )}
          <div className="leading-tight">
            <p className="font-bold text-gray-900">{weather.temp}°C</p>
            <p className="text-[10px] text-gray-500">{weather.label}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveStatusClock;
