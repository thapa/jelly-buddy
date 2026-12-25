'use client'

import { Toaster as Sonner, type ToasterProps } from 'sonner'

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      style={{ '--normal-bg': 'var(--primary)', '--normal-text': 'var(--primary-foreground)', '--normal-border': 'transparent', '--border-radius': '20px', '--width': '320px' } as React.CSSProperties}
      toastOptions={{ classNames: { toast: '!font-sans !text-sm !justify-center !text-center' } }}
      {...props}
    />
  )
}
