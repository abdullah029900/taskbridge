import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The preview gateway sends a different Host header; allow any host in dev.
  allowedHosts: true,
  env: {
    // Set by Amplify Gen 3 during cloud builds (non-secret values).
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
