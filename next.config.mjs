/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://cdn.pluggy.ai https://connect.pluggy.ai`,
  "style-src 'self' 'unsafe-inline' https://cdn.pluggy.ai https://connect.pluggy.ai",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""} https://api.pluggy.ai https://cdn.pluggy.ai https://connect.pluggy.ai https://*.pluggy.ai`,
  "frame-src 'self' https://connect.pluggy.ai https://cdn.pluggy.ai https://*.pluggy.ai",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Content-Security-Policy", value: cspDirectives },
        ],
      },
    ];
  },
};

export default nextConfig;
