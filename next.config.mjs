/** @type {import('next').NextConfig} */
const nextConfig = {
  productionBrowserSourceMaps: false,
  cacheMaxMemorySize: 20 * 1024 * 1024,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: [
    'pg',
    'pino',
    'pino-http',
    'better-auth',
    'lru-cache',
    '@google/genai',
    'resend',
  ],
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
};

export default nextConfig;
