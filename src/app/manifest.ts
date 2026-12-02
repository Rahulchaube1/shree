import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Qknow by EverestQ',
    short_name: 'Qknow',
    description:
      'Next-generation AI answer engine, evidence verifier, finance terminal, and AI image/video studio.',
    start_url: '/',
    display: 'standalone',
    background_color: '#080807',
    theme_color: '#080807',
    icons: [
      {src:'/brand/icon-192.png',sizes:'192x192',type:'image/png'},
      {
        src: '/brand/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
