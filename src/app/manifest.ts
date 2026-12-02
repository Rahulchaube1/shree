import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Qknow — Where Knowledge Begins',
    short_name: 'Qknow',
    description:
      'Next-generation AI answer engine, evidence verifier, finance terminal, and AI image/video studio.',
    start_url: '/',
    display: 'standalone',
    background_color: '#191A1A',
    theme_color: '#191A1A',
    icons: [
      {
        src: '/qknow-logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
