'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { CodeIcon } from 'lucide-react'
import { CodeBlock } from '@/components/code'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { decode, type Character } from '@/lib/engine'
import { tokens, wrapper } from '@/lib/flavour'
import { addJob, jelly, type Job } from '@/lib/journey'
import { snippets } from '@/lib/snippets'
import { cn } from '@/lib/utils'

/** The character somebody brought along from the studio, if any. It then plays every part. */
export const Own = createContext<Character | null>(null)

// Each band of the page is wrapped in its own flavour, and has its own jelly.
export function Band({ name, look, dark = false, turn = false, className, children, ...rest }: { name?: string; look: string; dark?: boolean; turn?: boolean } & React.ComponentProps<'section'>) {
  const own = useContext(Own), c = own || decode(look), shift = own && turn ? -60 : 55
  return (
    <section data-stop={name} data-look={look} data-bg={wrapper(c.color, dark, shift).page} data-dark={dark ? 1 : 0} style={tokens(c.color, dark, shift)} className={cn('relative bg-background text-foreground', dark && 'night', className)} {...rest}>
      {children}
    </section>
  )
}
/** The place where the jelly stands: as wide as the jelly, with its feet on the lower edge. */
export const Slot = ({ className, style }: { className?: string; style?: React.CSSProperties }) => <div data-slot-for-jelly aria-hidden className={className} style={style} />
export const Wide = ({ className, ...props }: React.ComponentProps<'div'>) => <div className={cn('mx-auto w-full max-w-[1240px] px-5 md:px-12', className)} {...props} />
export const Title = ({ className, ...props }: React.ComponentProps<'h2'>) => <h2 className={cn('text-[clamp(42px,5.9vw,84px)] leading-[.94] tracking-[-.01em]', className)} {...props} />
export const Say = ({ className, ...props }: React.ComponentProps<'p'>) => <p className={cn('max-w-[34ch] text-lg leading-normal md:text-xl', className)} {...props} />

export function useJob(name: string, make: () => Job) {
  const first = useRef(make)
  useEffect(() => addJob(name, first.current()), [name])
}

export function SeeCode({ job, look }: { job: keyof typeof snippets & string; look: string }) {
  const own = useContext(Own), [open, setOpen] = useState(false), who = own || decode(look), code = snippets[job]
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><CodeIcon />See the code</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent style={tokens(who.color)}>
          <div className="grid gap-2"><DialogTitle>This is all it takes</DialogTitle><DialogDescription>The same thing twice: once for any page, once for React.</DialogDescription></div>
          <Tabs defaultValue="html" className="min-w-0 gap-4">
            <TabsList aria-label="Language"><TabsTrigger value="html">HTML</TabsTrigger><TabsTrigger value="react">React</TabsTrigger></TabsList>
            <TabsContent value="html" className="min-w-0"><CodeBlock code={code.html(who)} onCopy={() => jelly.react('happy', 1.4)} /></TabsContent>
            <TabsContent value="react" className="min-w-0"><CodeBlock code={code.react(who)} onCopy={() => jelly.react('happy', 1.4)} /></TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  )
}
