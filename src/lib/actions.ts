import { accountStorage } from '@/lib/account/browser';
export const getSuggestions = async (chatHistory: [string, string][]) => {
  const chatModel = accountStorage.getItem('chatModelKey');
  const chatModelProvider = accountStorage.getItem('chatModelProviderId');

  const res = await fetch(`/api/suggestions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chatHistory,
      chatModel: {
        providerId: chatModelProvider,
        key: chatModel,
      },
    }),
  });

  const data = (await res.json()) as { suggestions: string[] };

  return data.suggestions;
};

export const getApproxLocation = async () => {
  try {
    const res = await fetch('https://free.freeipapi.com/api/json', {
      method: 'GET',
    });

    if (!res.ok) throw new Error('Location lookup failed');
    const data = await res.json();

    if (data?.latitude && data?.longitude) {
      return {
        latitude: data.latitude,
        longitude: data.longitude,
        city: data.cityName || 'San Francisco',
      };
    }
  } catch {
    // Fallback to San Francisco
  }

  return {
    latitude: 37.7749,
    longitude: -122.4194,
    city: 'San Francisco',
  };
};
