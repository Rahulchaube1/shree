export const POST = async (req: Request) => {
  try {
    const body: {
      lat: number;
      lng: number;
      measureUnit: 'Imperial' | 'Metric';
    } = await req.json();

    if (
      !Number.isFinite(body.lat) ||
      !Number.isFinite(body.lng) ||
      Math.abs(body.lat) > 90 ||
      Math.abs(body.lng) > 180
    ) {
      return Response.json(
        {
          message: 'Invalid request.',
        },
        { status: 400 },
      );
    }

    const metric = body.measureUnit === 'Metric';
    const params = new URLSearchParams({
      latitude: String(body.lat),
      longitude: String(body.lng),
      current:
        'temperature_2m,relative_humidity_2m,is_day,weather_code,wind_speed_10m',
      wind_speed_unit: metric ? 'ms' : 'mph',
      temperature_unit: metric ? 'celsius' : 'fahrenheit',
    });
    let data;
    try {
      const res = await fetch(
        'https://api.open-meteo.com/v1/forecast?' + params,
        { signal: AbortSignal.timeout(6500) },
      );
      data = await res.json();
      if (!res.ok || !data.current) throw new Error('Forecast unavailable');
    } catch {
      const url = new URL(
        'https://api.met.no/weatherapi/locationforecast/2.0/compact',
      );
      url.search = new URLSearchParams({
        lat: body.lat.toFixed(3),
        lon: body.lng.toFixed(3),
      }).toString();
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'EverestQ-Qknow/1.0 (https://qknow.everestqai.com)',
        },
        signal: AbortSignal.timeout(8500),
      });
      const entry = (await res.json()).properties?.timeseries?.[0]?.data;
      const details = entry?.instant?.details;
      if (!res.ok || !details)
        return Response.json(
          { message: 'Weather is temporarily unavailable.' },
          { status: 503 },
        );
      const symbol = String(
        entry.next_1_hours?.summary?.symbol_code ||
          entry.next_6_hours?.summary?.symbol_code ||
          '',
      );
      const code = symbol.includes('thunder')
        ? 95
        : symbol.includes('snow')
          ? 71
          : symbol.includes('rain')
            ? 61
            : symbol.includes('fog')
              ? 45
              : symbol.includes('partlycloudy')
                ? 2
                : symbol.includes('cloudy')
                  ? 3
                  : 0;
      data = {
        current: {
          temperature_2m:
            Math.round(
              (metric
                ? details.air_temperature
                : (details.air_temperature * 9) / 5 + 32) * 10,
            ) / 10,
          relative_humidity_2m: Math.round(details.relative_humidity),
          wind_speed_10m:
            Math.round(details.wind_speed * (metric ? 1 : 2.23694) * 10) / 10,
          weather_code: code,
          is_day: symbol.includes('night') ? 0 : 1,
        },
      };
    }

    const weather: {
      temperature: number;
      condition: string;
      humidity: number;
      windSpeed: number;
      icon: string;
      temperatureUnit: 'C' | 'F';
      windSpeedUnit: 'm/s' | 'mph';
    } = {
      temperature: data.current.temperature_2m,
      condition: '',
      humidity: data.current.relative_humidity_2m,
      windSpeed: data.current.wind_speed_10m,
      icon: '',
      temperatureUnit: body.measureUnit === 'Metric' ? 'C' : 'F',
      windSpeedUnit: body.measureUnit === 'Metric' ? 'm/s' : 'mph',
    };

    const code = data.current.weather_code;
    const isDay = data.current.is_day === 1;
    const dayOrNight = isDay ? 'day' : 'night';

    switch (code) {
      case 0:
        weather.icon = `clear-${dayOrNight}`;
        weather.condition = 'Clear';
        break;

      case 1:
        weather.icon = `cloudy-1-${dayOrNight}`;
        weather.condition = 'Mainly Clear';
        break;
      case 2:
        weather.icon = `cloudy-1-${dayOrNight}`;
        weather.condition = 'Partly Cloudy';
        break;
      case 3:
        weather.icon = `cloudy-1-${dayOrNight}`;
        weather.condition = 'Cloudy';
        break;

      case 45:
        weather.icon = `fog-${dayOrNight}`;
        weather.condition = 'Fog';
        break;
      case 48:
        weather.icon = `fog-${dayOrNight}`;
        weather.condition = 'Fog';
        break;

      case 51:
        weather.icon = `rainy-1-${dayOrNight}`;
        weather.condition = 'Light Drizzle';
        break;
      case 53:
        weather.icon = `rainy-1-${dayOrNight}`;
        weather.condition = 'Moderate Drizzle';
        break;
      case 55:
        weather.icon = `rainy-1-${dayOrNight}`;
        weather.condition = 'Dense Drizzle';
        break;

      case 56:
        weather.icon = `frost-${dayOrNight}`;
        weather.condition = 'Light Freezing Drizzle';
        break;
      case 57:
        weather.icon = `frost-${dayOrNight}`;
        weather.condition = 'Dense Freezing Drizzle';
        break;

      case 61:
        weather.icon = `rainy-2-${dayOrNight}`;
        weather.condition = 'Slight Rain';
        break;
      case 63:
        weather.icon = `rainy-2-${dayOrNight}`;
        weather.condition = 'Moderate Rain';
        break;
      case 65:
        weather.condition = 'Heavy Rain';
        weather.icon = `rainy-2-${dayOrNight}`;
        break;

      case 66:
        weather.icon = 'rain-and-sleet-mix';
        weather.condition = 'Light Freezing Rain';
        break;
      case 67:
        weather.condition = 'Heavy Freezing Rain';
        weather.icon = 'rain-and-sleet-mix';
        break;

      case 71:
        weather.icon = `snowy-2-${dayOrNight}`;
        weather.condition = 'Slight Snow Fall';
        break;
      case 73:
        weather.icon = `snowy-2-${dayOrNight}`;
        weather.condition = 'Moderate Snow Fall';
        break;
      case 75:
        weather.condition = 'Heavy Snow Fall';
        weather.icon = `snowy-2-${dayOrNight}`;
        break;

      case 77:
        weather.condition = 'Snow';
        weather.icon = `snowy-1-${dayOrNight}`;
        break;

      case 80:
        weather.icon = `rainy-3-${dayOrNight}`;
        weather.condition = 'Slight Rain Showers';
        break;
      case 81:
        weather.icon = `rainy-3-${dayOrNight}`;
        weather.condition = 'Moderate Rain Showers';
        break;
      case 82:
        weather.condition = 'Heavy Rain Showers';
        weather.icon = `rainy-3-${dayOrNight}`;
        break;

      case 85:
        weather.icon = `snowy-3-${dayOrNight}`;
        weather.condition = 'Slight Snow Showers';
        break;
      case 86:
        weather.icon = `snowy-3-${dayOrNight}`;
        weather.condition = 'Moderate Snow Showers';
        break;
      case 87:
        weather.condition = 'Heavy Snow Showers';
        weather.icon = `snowy-3-${dayOrNight}`;
        break;

      case 95:
        weather.condition = 'Thunderstorm';
        weather.icon = `scattered-thunderstorms-${dayOrNight}`;
        break;

      case 96:
        weather.icon = 'severe-thunderstorm';
        weather.condition = 'Thunderstorm with Slight Hail';
        break;
      case 99:
        weather.condition = 'Thunderstorm with Heavy Hail';
        weather.icon = 'severe-thunderstorm';
        break;

      default:
        weather.icon = `clear-${dayOrNight}`;
        weather.condition = 'Clear';
        break;
    }

    return Response.json(weather);
  } catch (err) {
    console.error('An error occurred while getting home widgets', err);
    return Response.json(
      {
        message: 'An error has occurred.',
      },
      {
        status: 500,
      },
    );
  }
};
