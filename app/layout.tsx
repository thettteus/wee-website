import type { Metadata, Viewport } from 'next'
import { Funnel_Display, Funnel_Sans } from 'next/font/google'
import { Shell } from '@/components/Shell'
import './globals.css'

const display = Funnel_Display({ subsets: ['latin'], variable: '--font-display' })
const text = Funnel_Sans({ subsets: ['latin'], variable: '--font-text' })

export const metadata: Metadata = {
  // Set SITE_URL when you build for the real address: link previews need it.
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:4321'),
  title: 'wee: big work, wee steps',
  description:
    'Build AI workflows you can read, limit and approve. Open source, on your own computer, with a local model or your own key.',
  openGraph: {
    type: 'website',
    siteName: 'wee',
    images: [{ url: '/preview.png', width: 1200, height: 630, alt: 'Big work, wee steps. Beside it, a globe of commits. A workflow goes around it and waits for approval.' }],
  },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  themeColor: '#121310', // the top of the page is dark in both themes
}

// Before the first paint, so a saved theme does not flash the other one.
const theme = `try{const t=localStorage.theme;if(t)document.documentElement.dataset.theme=t}catch{}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to the page
        </a>
        <Shell />
        <main id="main">{children}</main>
      </body>
    </html>
  )
}
