import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import Script from 'next/script'
import '@/kit/system.css'
import '@/kit/cards.css'
import '@/kit/motion.css'
import '@/kit/layout.css'
import './home.css'

const sans = Geist({ subsets: ['latin'], variable: '--geist' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--geist-mono', preload: false })

const base = process.env.NEXT_PUBLIC_BASE || ''
const about = 'Soft 3D characters that follow the mouse, wobble when poked and react to what visitors do. Free, open source, one 50 kB script.'
export const metadata: Metadata = {
  metadataBase: new URL('https://thapa.github.io'),
  title: 'Jelly Lab: 3D jelly characters for your website',
  description: about,
  icons: { icon: `${base}/icon.png`, apple: `${base}/apple-icon.png` },
  openGraph: { title: 'Jelly Lab: 3D jelly characters for your website', description: about, type: 'website', images: [{ url: `${base}/share.jpg`, width: 1200, height: 630, alt: 'Five jelly characters standing in a row' }] },
  twitter: { card: 'summary_large_image' },
  other: { 'page-type': 'software', 'site-kind': 'software' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff' }

// The words of the first screen wait for the entrance, but never longer than 700 ms.
const enter = `document.documentElement.classList.add('m-enter');setTimeout(function(){document.documentElement.classList.add('m-enter-done')},700)`

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-type="software" data-radius="soft" data-buttons="solid" data-motion="" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: enter }} /></head>
      <body>
        {children}
        <Script type="module" src={`${base}/kit/motion.js`} strategy="afterInteractive" />
      </body>
    </html>
  )
}
