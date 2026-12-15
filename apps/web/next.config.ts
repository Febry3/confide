import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@payroll/zk-compliance"],
  serverExternalPackages: ["snarkjs", "circomlibjs"],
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
