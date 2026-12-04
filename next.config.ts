import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  output: "export", images: { unoptimized: true }, poweredByHeader: false,
  // Optional portable build profile for hosts that cannot launch Node subprocesses.
  experimental: process.env.POCKET_CONSTRAINED_BUILD === "1" ? { webpackBuildWorker: false, workerThreads: true, cpus: 1 } : {},
};
export default nextConfig;
