/** @type {import('next').NextConfig} */
const nextConfig = {
  // ─────────────────────────────────────────────────────────────────────────
  // Standalone output — required for minimal Docker image
  // Generates a self-contained build in .next/standalone
  // ─────────────────────────────────────────────────────────────────────────
  output: "standalone",

  // ─────────────────────────────────────────────────────────────────────────
  // Image optimization — allowed external hosts
  // ─────────────────────────────────────────────────────────────────────────
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "localhost",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "test13.fireai.agency",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "test13.fireai.agency",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "api.aminpass.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "api.aminpass.com",
        pathname: "/**",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────
  // Disable the "X-Powered-By: Next.js" header for security
  // ─────────────────────────────────────────────────────────────────────────
  poweredByHeader: false,

  // ─────────────────────────────────────────────────────────────────────────
  // Security headers for all pages
  // ─────────────────────────────────────────────────────────────────────────
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
