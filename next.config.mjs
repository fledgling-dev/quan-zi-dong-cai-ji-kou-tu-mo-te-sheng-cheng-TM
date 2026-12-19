/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only the Windows installer build sets POD_STANDALONE; Vercel and dev keep the default output.
  // The separate distDir keeps the installer build from clobbering a running dev server's .next folder.
  ...(process.env.POD_STANDALONE ? { output: 'standalone', distDir: 'next-host' } : {}),
  experimental: { proxyClientMaxBodySize: 96 * 1024 * 1024 },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
