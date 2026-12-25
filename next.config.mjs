/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  logging: { incomingRequests: false },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
