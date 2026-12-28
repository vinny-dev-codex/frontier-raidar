import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    distDir: process.env.FRONTIER_PREVIEW_DB && process.env.NODE_ENV === "development" ? ".next-preview" : ".next",
    async headers() {
      return [
        {
          source: "/(.*)",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ],
        },
        {
          source: "/sw.js",
          headers: [
            { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
            { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          ],
        },
      ];
    },
};

export default nextConfig;
