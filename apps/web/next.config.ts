import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cameriq/shared-types'],
  async redirects() {
    return [
      {
        source: '/',
        has: [{ type: 'host', value: 'clientlogin.novyxsolutions.in' }],
        destination: '/login',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
