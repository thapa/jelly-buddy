import type { NextConfig } from 'next'
import path from 'node:path'

// The site is plain files, so it can live anywhere. On GitHub Pages it sits in a folder:
// npm run build:pages sets SITE_BASE.
const base = process.env.SITE_BASE || ''

const nextConfig: NextConfig = {
  output: 'export',
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE: base },
  devIndicators: false,
  // The landing page and the tools each have their own <html>, so the page for lost addresses brings one too.
  experimental: { globalNotFound: true },
  turbopack: {
    root: path.join(__dirname, '..'), // the jelly itself lives next door, in ../src and ../embed
    rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } },
  },
}
export default nextConfig
