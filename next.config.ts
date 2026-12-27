import type { NextConfig } from 'next'

// A static site: `next build` writes plain files to out/, so any host works.
const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  devIndicators: false,
  // Keeps `next dev` from writing an AGENTS.md into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
