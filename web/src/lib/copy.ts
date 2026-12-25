export async function copyText(text: string, near: Element = document.body): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const box = document.createElement('textarea'), was = document.activeElement as HTMLElement | null
    box.value = text; box.style.cssText = 'position:fixed;opacity:0'; near.append(box); box.select()
    const ok = document.execCommand('copy'); box.remove(); was?.focus?.({ preventScroll: true }); return ok
  }
}
