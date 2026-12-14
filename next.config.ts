import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // This app is fully authenticated and database-driven: every page reads the
  // session cookie and Prisma data at request time, so Cache Components
  // (static prerendering) does not apply.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
