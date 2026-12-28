import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow dev-server assets when the app is served behind a proxy.
  allowedDevOrigins: ["*"],
  env: {
    // Set by Amplify Gen 3 during cloud builds (non-secret values only).
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
