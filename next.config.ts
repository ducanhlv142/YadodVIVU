import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Cho phép upload ảnh tới 5MB qua Server Action (mặc định Next chỉ cho 1MB)
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "qr.sepay.vn" },
    ],
  },
};

export default nextConfig;
