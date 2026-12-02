'use client';
import { useEffect, useState } from 'react';
export default function DestinationTime({ zone }: { zone: string }) {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    setNow(new Date());
    const clock = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(clock);
  }, [zone]);
  if (!now) return null;
  return (
    <p className="qf-local">
      Local time ·{' '}
      <time dateTime={now.toISOString()}>
        {new Intl.DateTimeFormat(undefined, {
          timeZone: zone,
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          timeZoneName: 'short',
        }).format(now)}
      </time>{' '}
      · {zone}
    </p>
  );
}
