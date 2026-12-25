'use client'

import { useMemo, useRef, useState } from 'react'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { copyText } from '@/lib/copy'
import { guides } from '@/lib/snippets'
import type { Character } from '@/lib/engine'

// Comments a little quieter, text in quotes a little brighter. That is all code needs here.
const paint = (code: string) => code.split(/((?:^|(?<=\s))\/\/ .*|"[^"\n]*"|'[^'\n]*')/gm).map((part, i) =>
  i % 2 ? <span key={i} className={part.startsWith('//') ? 'opacity-55' : 'text-[color-mix(in_srgb,var(--jelly),white_58%)]'}>{part}</span> : part)

export function CodeBlock({ code, onCopy }: { code: string; onCopy?: () => void }) {
  const [state, setState] = useState<'' | 'ok' | 'no'>(''), pre = useRef<HTMLPreElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const painted = useMemo(() => paint(code), [code])
  const copy = async () => {
    const ok = await copyText(code, pre.current?.parentElement || undefined)
    // Where copying is blocked, the code is left selected for the keyboard.
    if (!ok && pre.current) getSelection()?.selectAllChildren(pre.current)
    setState(ok ? 'ok' : 'no'); clearTimeout(timer.current); timer.current = setTimeout(() => setState(''), 2200); if (ok) onCopy?.()
  }
  return (
    <div className="relative min-w-0 rounded-lg bg-[color-mix(in_srgb,var(--foreground)_82%,black)] text-[#fff6f2] in-[.night]:bg-black/40">
      <pre ref={pre} tabIndex={0} className="max-h-[46dvh] overflow-auto p-5 pb-16 font-mono text-[13px] leading-[1.65] wrap-anywhere whitespace-pre-wrap outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">{painted}</pre>
      <Button size="sm" className="absolute right-3 bottom-3 bg-white text-black hover:bg-white/85 focus-visible:outline-white" onClick={copy}>
        {state === 'ok' ? <CheckIcon /> : <CopyIcon />}<span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'no' ? 'Selected, copy it' : 'Copy'}</span>
      </Button>
    </div>
  )
}

export function Install({ who, onCopy }: { who: Character; onCopy?: () => void }) {
  return (
    <Tabs defaultValue={guides[0].name} className="min-w-0 gap-5">
      <TabsList aria-label="Where is your site?">{guides.map(g => <TabsTrigger key={g.name} value={g.name} className="max-sm:px-3">{g.name}</TabsTrigger>)}</TabsList>
      {guides.map(g => (
        <TabsContent key={g.name} value={g.name} className="grid min-w-0 gap-3 text-[15px]">
          {g.steps.map(([say, code]) => <div key={say} className="grid min-w-0 gap-3"><p className="text-muted-foreground">{say}</p><CodeBlock code={code(who)} onCopy={onCopy} /></div>)}
        </TabsContent>
      ))}
    </Tabs>
  )
}
