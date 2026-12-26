import type { Metadata, Viewport } from 'next'
import { Playground } from '@/components/play/play'

const base = process.env.NEXT_PUBLIC_BASE || ''
export const metadata: Metadata = {
  title: 'Playground', description: 'A soft jelly to poke, tickle, throw and feed. Made for small hands on a tablet.',
  manifest: `${base}/play/manifest.webmanifest`, appleWebApp: { capable: true, title: 'Jelly', statusBarStyle: 'black-translucent' },
  other: { 'apple-mobile-web-app-capable': 'yes' }, // older iPads know only this one
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover', themeColor: '#ffcf96' }
export default function Page() { return <Playground /> }
