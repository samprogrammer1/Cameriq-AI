import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cameriq/shared-types'],
};

export default nextConfig;
