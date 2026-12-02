import path from 'node:path';
import pkg from './package.json' with { type: 'json' };

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  images: {
    remotePatterns: [
      {
        hostname: 's2.googleusercontent.com',
      },
    ],
  },
  serverExternalPackages: [
    '@napi-rs/canvas',
    'pdf-parse',
    'jsdom',
    '@ffmpeg-installer/ffmpeg',
    'file-type',
  ],
  outputFileTracingIncludes: {
    '/api/studio': ['./node_modules/@ffmpeg-installer/linux-x64/ffmpeg'],
    '/api/uploads': [
      './node_modules/@napi-rs/canvas/**',
      './node_modules/@napi-rs/canvas-linux-x64-gnu/**',
      './node_modules/@napi-rs/canvas-linux-x64-musl/**',
    ],
  },
  outputFileTracingExcludes: {
    '*': ['node_modules/onnxruntime-*/**','node_modules/@huggingface/**','node_modules/playwright*/**','node_modules/@img/sharp-{darwin,win32}*/**','node_modules/officeparser/**','node_modules/typescript/**','node_modules/@next/swc*/**'],
  },
  env: {
    NEXT_PUBLIC_VERSION: pkg.version,
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
