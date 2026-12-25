// Runs in the background; build-worker.mjs packs it into worker-code.js.
import { shapeSteps } from './shape-data.js'
onmessage = ({ data: name }) => {
  const steps = shapeSteps(name); let r; do r = steps.next(); while (!r.done)
  const d = r.value, seen = new Set()
  const walk = o => { for (const v of Object.values(o)) if (ArrayBuffer.isView(v)) seen.add(v.buffer); else if (v && typeof v === 'object') walk(v) }
  // The lists of triangles are shared between shapes, so those are copied.
  d.fine.idx = d.fine.idx.slice(); d.coarse.idx = d.coarse.idx.slice(); walk(d)
  postMessage([name, d], [...seen])
}
