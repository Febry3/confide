import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/storybook", destination: "/design-system", permanent: false }];
  },
  transpilePackages: ["@payroll/zk-compliance"],
  serverExternalPackages: [
    "snarkjs",
    "circomlibjs",
    "pg",
    "drizzle-orm",
    "@electric-sql/pglite",
    "nodemailer",
  ],
  webpack: (config) => {
    config.resolve.fallback = {
      ...(config.resolve.fallback ?? {}),
      fs: false,
      path: false,
      os: false,
      crypto: false,
      stream: false,
      buffer: false,
      readline: false,
      constants: false,
      worker_threads: false,
    };
    return config;
  },
};

export default nextConfig;
