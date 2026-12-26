'use client'

import { useEffect, useRef } from 'react'
import { startJourney } from '@/lib/journey'
import { BASE, Slot, Stop, useJob } from './parts'

/** The page for addresses that lead nowhere. It does what the landing page promises. */
export function LostPage() {
  const host = useRef<HTMLDivElement>(null)
  useJob('lost-page', () => ({ mood: 'sad' }))
  useEffect(() => { const trip = startJourney(host.current!, null); return () => trip.destroy() }, [])
  return (
    <main id="top">
      <div className="track" aria-hidden="true"><div ref={host} className="traveller" /></div>
      <Stop name="lost-page" look="shape=droplet&color=ff6f5e" ground="#ffffff" className="hero lost-page" aria-labelledby="lost-h">
        <div className="wrap">
          <h1 id="lost-h">This page does not exist</h1>
          <p className="t-lead">The link may be old, or a letter went missing on the way.</p>
          <div className="btn-row"><a className="btn btn--primary" href={`${BASE}/`}>See the start page</a><a className="btn btn--secondary" href={`${BASE}/studio/`}>Try the studio</a></div>
          <div className="zero" role="img" aria-label="404, with a sorry jelly as the zero"><span>4</span><Slot className="zero__slot" /><span>4</span></div>
        </div>
      </Stop>
    </main>
  )
}
