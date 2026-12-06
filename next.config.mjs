/** @type {import('next').NextConfig} */
const nextConfig = {
  // Demo multi-akun dalam 1 browser: tiap subdomain *.localhost punya cookie sesi sendiri,
  // mis. customer.localhost:3000, pegawai.localhost:3000, kurir.localhost:3000, admin.localhost:3000.
  allowedDevOrigins: ["*.localhost", "127.0.0.1"],
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "54321", pathname: "/storage/v1/object/public/**" },
      { protocol: "http", hostname: "localhost", port: "54321", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  eslint: { ignoreDuringBuilds: false },
};

export default nextConfig;
