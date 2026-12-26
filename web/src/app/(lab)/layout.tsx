import type { Metadata, Viewport } from 'next'
import { Bagel_Fat_One, DM_Mono, Onest } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import { tokens } from '@/lib/flavour'
import './globals.css'

const bagel = Bagel_Fat_One({ weight: '400', subsets: ['latin'], variable: '--font-bagel' })
const onest = Onest({ subsets: ['latin'], variable: '--font-onest' })
const mono = DM_Mono({ weight: '400', subsets: ['latin'], variable: '--font-dm-mono', preload: false })

const base = process.env.NEXT_PUBLIC_BASE || ''
const about = 'A soft 3D jelly character for your website. It watches the mouse, wobbles when you poke it and reacts to what people do. Free, one line of code.'
export const metadata: Metadata = {
  metadataBase: new URL('https://thapa.github.io'),
  title: { default: 'Jelly Lab: a jelly character for your website', template: '%s · Jelly Lab' },
  description: about,
  icons: { icon: `${base}/icon.png`, apple: `${base}/apple-icon.png` },
  openGraph: { title: 'Put a little jelly on your website', description: about, type: 'website', images: [{ url: `${base}/share.jpg`, width: 1200, height: 630, alt: 'A smiling red jelly standing on the word jelly' }] },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bagel.variable} ${onest.variable} ${mono.variable}`} style={tokens('#ff2f5b')} suppressHydrationWarning>
      <body>
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  )
}
