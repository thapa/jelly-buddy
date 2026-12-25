// A big canvas as a PNG file. Browsers make those only when the page has nothing
// better to do, and next to a moving jelly that takes many seconds, so a worker does it.
const JOB = `onmessage = async ({ data }) => { const c = new OffscreenCanvas(data.width, data.height); c.getContext('2d').drawImage(data, 0, 0); postMessage(await c.convertToBlob({ type: 'image/png' })) }`

export async function toPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  try {
    const url = URL.createObjectURL(new Blob([JOB], { type: 'text/javascript' })), worker = new Worker(url)
    try {
      const picture = await createImageBitmap(canvas)
      return await new Promise<Blob>((done, fail) => { worker.onmessage = e => done(e.data); worker.onerror = worker.onmessageerror = fail; worker.postMessage(picture, [picture]) })
    } finally { worker.terminate(); URL.revokeObjectURL(url) }
  } catch { return new Promise(done => canvas.toBlob(done, 'image/png')) }
}
