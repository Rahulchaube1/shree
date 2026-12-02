'use client';

import { accountStorage } from '@/lib/account/browser';
import { Wind, Droplets } from '@/components/brand/Icons';
import { useEffect, useState } from 'react';
import { getApproxLocation } from '@/lib/actions';

const WeatherWidget = () => {
  const [data, setData] = useState({
    temperature: 0,
    condition: '',
    location: '',
    humidity: 0,
    windSpeed: 0,
    icon: 'clear-day',
    temperatureUnit: 'C',
    windSpeedUnit: 'm/s',
  });

  const [loading, setLoading] = useState(true);

  const getLocation = async (
    callback: (location: {
      latitude: number;
      longitude: number;
      city: string;
    }) => void,
  ) => {
    try {
      if (navigator.geolocation && navigator.permissions) {
        const result = await navigator.permissions.query({
          name: 'geolocation',
        });

        if (result.state === 'granted') {
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              try {
                const res = await fetch(
                  `https://api-bdc.io/data/reverse-geocode-client?latitude=${position.coords.latitude}&longitude=${position.coords.longitude}&localityLanguage=en`,
                );
                const geo = await res.json();
                callback({
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                  city: geo.locality || geo.city || 'Local',
                });
              } catch {
                callback(await getApproxLocation());
              }
            },
            async () => {
              callback(await getApproxLocation());
            },
          );
          return;
        }
      }
    } catch {
      // Fall back to approximate location
    }
    callback(await getApproxLocation());
  };

  const updateWeather = async () => {
    getLocation(async (location) => {
      try {
        const res = await fetch(`/api/weather`, {
          method: 'POST',
          body: JSON.stringify({
            lat: location.latitude,
            lng: location.longitude,
            measureUnit: accountStorage.getItem('measureUnit') ?? 'Metric',
          }),
        });

        const payload = await res.json();
        if (res.status !== 200) {
          setLoading(false);
          return;
        }

        setData({
          temperature: Math.round(payload.temperature),
          condition: payload.condition,
          location: location.city,
          humidity: payload.humidity,
          windSpeed: payload.windSpeed,
          icon: payload.icon,
          temperatureUnit: payload.temperatureUnit,
          windSpeedUnit: payload.windSpeedUnit,
        });
      } catch (err) {
        console.error('Error fetching weather data', err);
      } finally {
        setLoading(false);
      }
    });
  };

  useEffect(() => {
    updateWeather();
    const intervalId = setInterval(updateWeather, 60 * 1000);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <a
      href={`/?q=${encodeURIComponent(`Weather in ${data.location || 'San Francisco'}`)}`}
      className="group bg-white dark:bg-[#303030] rounded-xl border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-150 flex flex-row items-center w-full h-[88px] px-3.5 py-2.5 gap-3.5"
    >
      {loading ? (
        <div className="flex items-center w-full gap-3 animate-pulse">
          <div className="h-11 w-11 rounded-full bg-light-200 dark:bg-dark-200 shrink-0" />
          <div className="flex flex-col flex-1 gap-2">
            <div className="h-3.5 w-24 rounded bg-light-200 dark:bg-dark-200" />
            <div className="h-3 w-32 rounded bg-light-200 dark:bg-dark-200" />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center justify-center w-14 shrink-0">
            <img
              src={`/brand/qknows/weather/${data.icon}.webp`}
              alt={data.condition}
              className="h-9 w-9"
            />
            <span className="text-[15px] font-semibold tabular-nums text-pplx-ink dark:text-pplx-offwhite leading-tight mt-0.5">
              {data.temperature}°{data.temperatureUnit}
            </span>
          </div>
          <div className="flex flex-col justify-between flex-1 h-full py-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite truncate group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
                {data.location}
              </span>
              <span className="text-[11px] font-medium text-pplx-teal dark:text-pplx-cyan shrink-0">
                Now
              </span>
            </div>
            <span className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
              {data.condition}
            </span>
            <div className="flex items-center gap-3 text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
              <span className="inline-flex items-center gap-1">
                <Droplets size={11} />
                {data.humidity}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind size={11} />
                {data.windSpeed} {data.windSpeedUnit}
              </span>
            </div>
          </div>
        </>
      )}
    </a>
  );
};

export default WeatherWidget;
