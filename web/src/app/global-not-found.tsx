import type { Metadata } from 'next'
import HomeLayout from './(home)/layout'
import { LostPage } from '@/components/landing/lost'

export const metadata: Metadata = { title: 'Page not found: Jelly Lab', description: 'This address leads nowhere.', robots: { index: false } }
export default function NotFound() { return <HomeLayout><LostPage /></HomeLayout> }
