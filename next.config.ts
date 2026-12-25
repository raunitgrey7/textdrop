import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: import.meta.dirname,
  // The local database is only for development. It must not end up in the deployed functions.
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingExcludes: { '/*': ['node_modules/@electric-sql/**'] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // A paste link is a secret, so it is never passed on to other sites.
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      { source: '/p/:id', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    ];
  },
};

export default config;
