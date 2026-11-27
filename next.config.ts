import type { NextConfig } from "next";

const comuni = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

// La console docenti non deve poter essere incorniciata in altri siti (clickjacking).
// Le pagine pubbliche invece sì: così il calendario si può aggiungere come scheda di Teams.
const soloDiretto = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: comuni },
      { source: "/admin", headers: soloDiretto },
      { source: "/admin/:path*", headers: soloDiretto },
      { source: "/api/admin/:path*", headers: soloDiretto },
    ];
  },
};

export default nextConfig;
