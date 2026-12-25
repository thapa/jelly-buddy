'use client'
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { FIELDS, mount } from './dist/jelly.js'

const NAMES = { seeThrough: 'clear', shine: 'gloss', thickness: 'puff' }
const OPTIONS = new Set([...Object.keys(FIELDS), ...Object.keys(NAMES), 'background', 'character'])

// <Jelly shape="star" color="#1fa2ff" mood="thinking" style={{ width: 300 }} />
// ref.current has hop(), react(mood, seconds) and look(element).
export const Jelly = forwardRef(function Jelly(
  { mood = 'idle', onPoke, label = 'Jelly character', ...props }, ref,
) {
  const host = useRef(null), jelly = useRef(null), poke = useRef(onPoke)
  poke.current = onPoke
  // Options go to the jelly, everything else (style, className, id ...) to the box around it.
  const given = {}, rest = {}
  for (const [k, v] of Object.entries(props)) if (OPTIONS.has(k)) { if (v != null) given[NAMES[k] || k] = v } else rest[k] = v

  useEffect(() => {
    const j = jelly.current = mount(host.current, { ...given, mood, onPoke: () => poke.current?.() })
    return () => { j.destroy(); jelly.current = null }
  }, [])
  useEffect(() => { jelly.current?.set(given) }, [JSON.stringify(given)])
  useEffect(() => { if (jelly.current) jelly.current.mood = mood }, [mood])
  useImperativeHandle(ref, () => ({
    hop: s => jelly.current?.hop(s), react: (m, s) => jelly.current?.react(m, s), look: (t, y) => jelly.current?.look(t, y),
  }), [])
  return createElement('div', { ...rest, ref: host, role: 'img', 'aria-label': label })
})
export default Jelly
