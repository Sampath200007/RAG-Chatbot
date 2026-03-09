// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@xenova/transformers",
    "@langchain/community",
    "sharp",
    "onnxruntime-node",
  ],
};

export default nextConfig;