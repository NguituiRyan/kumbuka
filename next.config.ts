import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Case pages read the dataset, answer key and published runs from disk; ship them with the server function.
  outputFileTracingIncludes: {
    "/**": ["./data/*.json", "./public/runs/*.json", "./knowledge/*.md"],
  },
  outputFileTracingExcludes: {
    "/**": ["./runs-dev/**", "./video/**", "./.env*"],
  },
  partialPrefetching: true,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
