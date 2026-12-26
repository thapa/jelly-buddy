import type { Metadata } from 'next'
import { Studio } from '@/components/studio/studio'

export const metadata: Metadata = { title: 'Studio', description: 'Make your own jelly character: shape, color, face, feel and nature. Then take the code, a link or a picture.' }
export default function Page() { return <Studio /> }
