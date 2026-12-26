import { sphereMesh } from './shapes.js'
import { shapeData, prepareShape, shapeReady } from './shape-data.js'
import { N } from './lattice.js'
import { isLogo, paintLogo } from './logo.js'
import { wearMesh } from './wear.js'
import * as S from './shaders.js'

const FLOOR = -1
export { FLOOR, shapeData, prepareShape, shapeReady }

// Programs are all started first and asked for later, so the browser can make
// them side by side without holding up the page.
function program(gl, vs, fs, feedback) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s)
  }
  if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(p)
  return p
}
function finish(gl, p) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error((gl.getAttachedShaders(p) || []).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p))
  const u = { p }
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(p, i).name
    u[n] = gl.getUniformLocation(p, n)
  }
  return u
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('This browser cannot draw the jelly (WebGL 2 is missing).')
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw the jelly.')
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    this.started = {
      skin: program(gl, S.skinVert, S.nullFrag, ['oPos', 'oNrm']),
      thick: program(gl, S.meshVert, S.thickFrag),
      back: program(gl, S.meshVert, S.backFrag),
      bubble: program(gl, S.bubbleVert, S.bubbleFrag),
      bit: program(gl, S.bitVert, S.bitFrag),
      shade: program(gl, S.shadeVert, S.shadeFrag),
      soft: program(gl, S.softVert, S.softFrag),
      floor: program(gl, S.floorVert, S.floorFrag),
      jelly: program(gl, S.meshVert, S.jellyFrag),
      ball: program(gl, S.ballVert, S.jellyFrag),
    }
    this.tf = gl.createTransformFeedback()
    this.field = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_3D, this.field)
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA32F, N, N, N)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.NEAREST)
    this.shapes = {}; this.paints = {}
    this.empty = gl.createVertexArray()
    this.sphere = this.makeSphere()
    this.shadeTex = this.target(256, 256, gl.RGBA16F, true)
    this.shadeFbo = this.fbo([this.shadeTex])
    this.softTex = this.target(192, 192, gl.RGBA16F); this.softFbo = this.fbo([this.softTex])
    this.screen = { fbo: null, w: 0, h: 0 } // where a picture goes, with the layers that belong to it
    this.fieldAt = null; this.photos = []
  }
  // False while the graphics card is still getting ready.
  ready() {
    if (this.p) return true
    const gl = this.gl, all = Object.entries(this.started)
    if (this.parallel && !gl.isContextLost() && all.some(([, p]) => !gl.getProgramParameter(p, this.parallel.COMPLETION_STATUS_KHR))) return false
    this.p = Object.fromEntries(all.map(([k, p]) => [k, finish(gl, p)]))
    return true
  }

  // Hats and glasses have a program of their own, made only when one is worn.
  dressing() {
    if (this.p?.wear) return true
    const gl = this.gl, p = this.sewing ||= program(gl, S.wearVert, S.wearFrag)
    if (!this.p || (this.parallel && !gl.isContextLost() && !gl.getProgramParameter(p, this.parallel.COMPLETION_STATUS_KHR))) return false
    this.p.wear = finish(gl, p)
    return true
  }
  piece({ kind, name }) {
    const have = (this.pieces ||= {})[kind + name]; if (have) return have
    const gl = this.gl, m = wearMesh(kind, name), vao = gl.createVertexArray(), b = this.buffer(m.data); gl.bindVertexArray(vao)
    for (const [loc, n, at] of [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]]) this.attrib(b, loc, n, 56, at)
    this.index(m.idx); gl.bindVertexArray(null)
    return this.pieces[kind + name] = { vao, solid: m.solid, lens: m.lens }
  }
  // lens: the see-through parts, which come after everything solid.
  wear(s, lens) {
    const gl = this.gl, u = this.p.wear
    for (const w of s.wear) {
      const m = this.piece(w), n = lens ? m.lens : m.solid; if (!n) continue
      gl.uniformMatrix4fv(u.uAt, false, w.at); gl.uniform4fv(u.uForm, w.form); gl.uniform3fv(u.uOwn, w.dye); gl.uniform4fv(u.uLens, w.lens)
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, lens ? m.solid * 2 : 0)
    }
  }

  buffer(data, usage) {
    const gl = this.gl, b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage ?? gl.STATIC_DRAW); this.made?.push(b)
    return b
  }
  attrib(buf, loc, size, stride = 0, offset = 0, div = 0) {
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset)
    if (div) gl.vertexAttribDivisor(loc, div)
  }
  index(data) {
    const gl = this.gl, b = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); this.made?.push(b)
  }
  makeSphere() {
    const gl = this.gl, big = sphereMesh(4), small = sphereMesh(2)
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao)
    this.attrib(this.buffer(big.pos), 0, 3); this.index(big.idx)
    gl.bindVertexArray(null)
    const flake = [0, 0, 0], tri = []
    for (let i = 0; i < 6; i++) { flake.push(Math.cos(i * Math.PI / 3), 0, Math.sin(i * Math.PI / 3)); tri.push(0, i + 1, (i + 1) % 6 + 1) }
    return { vao, n: big.idx.length, dot: this.buffer(small.pos), dotIdx: small.idx, flake: this.buffer(new Float32Array(flake)), flakeIdx: new Uint16Array(tri) }
  }
  shape(name) {
    if (this.shapes[name]) return this.shapes[name]
    const gl = this.gl, d = shapeData(name), m = d.fine
    if (isLogo(name)) this.tidy(name)
    const first = this.made = [], pos = this.buffer(m.pos), nrm = this.buffer(m.nrm), out = this.buffer(m.count * 24, gl.DYNAMIC_COPY)
    const src = gl.createVertexArray(); gl.bindVertexArray(src)
    this.attrib(pos, 0, 3); this.attrib(nrm, 1, 3)
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao)
    this.attrib(pos, 0, 3); this.attrib(nrm, 1, 3); this.attrib(out, 2, 3, 24, 0); this.attrib(out, 3, 3, 24, 12)
    this.index(m.idx)
    const bub = gl.createVertexArray(); gl.bindVertexArray(bub)
    this.attrib(this.sphere.dot, 0, 3); this.attrib(this.buffer(d.bubbles), 4, 4, 0, 0, 1); this.index(this.sphere.dotIdx)
    const bits = {}
    for (const [k, buf, idx] of [['glitter', this.sphere.flake, this.sphere.flakeIdx], ['sprinkles', this.sphere.dot, this.sphere.dotIdx]]) {
      const a = gl.createVertexArray(), b = d.bits[k]; gl.bindVertexArray(a)
      this.attrib(buf, 0, 3); this.attrib(this.buffer(b.at), 4, 4, 0, 0, 1); this.attrib(this.buffer(b.turn), 5, 4, 0, 0, 1); this.index(idx)
      bits[k] = { vao: a, n: idx.length, count: b.count }
    }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.made = null
    return this.shapes[name] = { made: first, dense: d.dense || 1, bits, src, vao, out, bub, count: m.count, n: m.idx.length, bubbles: d.bubbles.length / 4 }
  }
  // Every step of a logo's thickness is a body of its own, so only the last few are kept.
  tidy() {
    const gl = this.gl, old = Object.keys(this.shapes).filter(isLogo)
    for (const k of old.slice(0, -3)) { const s = this.shapes[k]; s.made.forEach(b => gl.deleteBuffer(b)); for (const v of [s.src, s.vao, s.bub, s.bits.glitter.vao, s.bits.sprinkles.vao]) gl.deleteVertexArray(v); delete this.shapes[k] }
  }
  // The colours of a logo besides its main one, as a picture laid over the body.
  paint(id, inks) {
    const logo = id.slice(10), key = inks + logo; if (key in this.paints) return this.paints[key]
    const gl = this.gl, old = Object.keys(this.paints); if (old.length > 3) { gl.deleteTexture(this.paints[old[0]]); delete this.paints[old[0]] }
    const pic = paintLogo(logo, inks); if (!pic) return this.paints[key] = null
    const t = this.target(pic.width, pic.height, gl.RGBA8)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pic.width, pic.height, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    return this.paints[key] = t
  }
  target(w, h, format, mips) {
    const gl = this.gl, t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  fbo(texs, depth) {
    const gl = this.gl, f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This graphics card cannot draw the jelly.')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return f
  }
  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    this.screen.w = w; this.screen.h = h
  }

  // The inside of the jelly is drawn on layers of its own. They only cover the
  // jelly, however big the canvas is. Returns where they sit: left, bottom, width, height.
  layers(out, [x0, y0, x1, y1]) {
    const gl = this.gl, { w, h } = out, edge = 24
    const span = (lo, hi, n) => { lo = Math.max((lo * 0.5 + 0.5) * n, -edge); hi = Math.min((hi * 0.5 + 0.5) * n, n + edge); return hi - lo > 8 ? [lo, hi] : [0, 8] }
    const [l, r] = span(x0, x1, w), [d, u] = span(y0, y1, h), need = [r - l, u - d]
    const had = out.size, small = had && need[0] < had[0] * 0.6 && need[1] < had[1] * 0.6
    out.idle = small ? (out.idle || 0) + 1 : 0
    if (!had || need[0] > had[0] || need[1] > had[1] || out.idle > 60) {
      const step = v => Math.ceil((v * 1.08) / 32) * 32, W = step(had && !small ? Math.max(need[0], had[0]) : need[0]), H = step(had && !small ? Math.max(need[1], had[1]) : need[1])
      this.drop(out); out.size = [W, H]; out.idle = 0
      const a = Math.ceil(W * 0.6), b = Math.ceil(H * 0.6)
      out.a = a; out.b = b
      out.thick = this.target(a, b, gl.RGBA16F); out.back = this.target(a, b, gl.RGBA16F, true); out.inside = this.target(a, b, gl.RGBA8)
      out.depth = this.depth(a, b)
      out.thickFbo = this.fbo([out.thick]); out.backFbo = this.fbo([out.back, out.inside], out.depth); out.insideFbo = this.fbo([out.inside])
    }
    const [W, H] = out.size
    return [Math.round((l + r - W) / 2), Math.round((d + u - H) / 2), W, H]
  }
  depth(w, h, samples = 0) {
    const gl = this.gl, d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d)
    samples ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
    return d
  }
  drop(out) {
    const gl = this.gl
    for (const k of ['thick', 'back', 'inside', 'bits']) if (out[k]) { gl.deleteTexture(out[k]); out[k] = null }
    for (const k of ['thickFbo', 'backFbo', 'insideFbo', 'bitFbo']) if (out[k]) { gl.deleteFramebuffer(out[k]); out[k] = null }
    for (const k of ['depth', 'bitDepth']) if (out[k]) { gl.deleteRenderbuffer(out[k]); out[k] = null }
  }
  // Only needed once something is mixed into the jelly. Full size, so small pieces stay crisp.
  bitTarget(out) {
    if (out.bits) return
    const gl = this.gl, [w, h] = out.size; gl.activeTexture(gl.TEXTURE5); out.bits = this.target(w, h, gl.RGBA16F)
    out.bitDepth = this.depth(w, h); out.bitFbo = this.fbo([out.bits], out.bitDepth)
  }

  // A picture that does not touch the canvas. It arrives in `into` a moment
  // later, so nothing has to wait for the graphics card; `now` waits anyway.
  photo(scene, size, into, now) {
    const gl = this.gl; let c = this.camera
    if (!c || c.w !== size) {
      if (c) { this.drop(c); gl.deleteFramebuffer(c.fbo); gl.deleteFramebuffer(c.flat); gl.deleteRenderbuffer(c.colour); gl.deleteRenderbuffer(c.deep) }
      c = this.camera = { w: size, h: size }
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES))
      c.colour = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c.colour); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, size, size)
      c.deep = this.depth(size, size, samples)
      c.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c.colour); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c.deep)
      const t = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, size, size)
      c.flat = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, c.flat); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t)
    }
    this.draw(scene, c)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.flat)
    gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.flat)
    if (now) { const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); this.develop(px, size, into) }
    else {
      const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size * 4, gl.STREAM_READ)
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      this.photos.push({ b, size, into, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }); gl.flush()
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return into
  }
  // Hands out the photos that are done.
  collect() {
    const gl = this.gl
    while (this.photos.length) {
      const f = this.photos[0], s = gl.clientWaitSync(f.sync, 0, 0)
      if (s === gl.TIMEOUT_EXPIRED) return
      const px = new Uint8Array(f.size * f.size * 4)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, f.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      gl.deleteBuffer(f.b); gl.deleteSync(f.sync); this.photos.shift(); this.develop(px, f.size, f.into)
    }
  }
  // Bottom-up with the colour already dimmed by its opacity, to the other way around.
  develop(px, size, into) {
    const g = into.getContext('2d'), out = g.createImageData(size, size), q = out.data
    for (let y = 0; y < size; y++) for (let i = (size - 1 - y) * size * 4, o = y * size * 4, end = o + size * 4; o < end; i += 4, o += 4) {
      const a = px[i + 3]; if (!a) continue
      const k = 255 / a; q[o] = px[i] * k; q[o + 1] = px[i + 1] * k; q[o + 2] = px[i + 2] * k; q[o + 3] = a
    }
    g.putImageData(out, 0, 0)
  }

  poseUniforms(u, s) {
    const gl = this.gl
    gl.uniform1i(u.uField, 0)
    gl.uniform4fv(u.uPose, s.pose); gl.uniform4f(u.uBase, s.bottom, s.height, FLOOR, 0); gl.uniform3fv(u.uDims, s.dims)
    gl.uniform3fv(u.uOff, s.off); gl.uniform2f(u.uYaw, Math.cos(s.yaw), Math.sin(s.yaw))
    gl.uniform4fv(u.uTouch, s.touch); gl.uniform3fv(u.uTouchBy, s.touchBy)
  }
  faceUniforms(u, s) {
    const gl = this.gl
    if (!u.uFace) return
    gl.uniform4fv(u.uFace, s.face); gl.uniform4fv(u.uEyeL, s.eyeL); gl.uniform4fv(u.uEyeR, s.eyeR)
    gl.uniform4fv(u.uMouth, s.mouth); gl.uniform3fv(u.uDims, s.dims); gl.uniform2fv(u.uKinds, s.kinds); if (u.uFaceFx) gl.uniform4fv(u.uFaceFx, s.faceFx)
  }

  draw(s, out = this.screen) {
    const gl = this.gl, P = this.p, m = this.shape(s.shape), { w, h } = out
    const worn = s.wear?.length && this.dressing()
    const [cx, cy, W, H] = this.layers(out, s.bounds || [-1, -1, 1, 1]), { a, b } = out
    // The same view, cut down to the layers.
    const vp = new Float32Array(s.vp), kx = w / W, ky = h / H, ox = (w - 2 * cx) / W - 1, oy = (h - 2 * cy) / H - 1
    for (let q = 0; q < 16; q += 4) { vp[q] = s.vp[q] * kx + s.vp[q + 3] * ox; vp[q + 1] = s.vp[q + 1] * ky + s.vp[q + 3] * oy }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, this.field)
    if (this.fieldAt !== s.fieldAt || s.fieldAt === undefined) { gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RGBA, gl.FLOAT, s.fieldData()); this.fieldAt = s.fieldAt }

    // 1. bend the skin once, reuse it everywhere
    gl.useProgram(P.skin.p); this.poseUniforms(P.skin, s)
    gl.bindVertexArray(m.src); gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, m.out)
    gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, m.count); gl.endTransformFeedback()
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindVertexArray(m.vao)

    // 2. light through the jelly onto the floor
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeFbo); gl.viewport(0, 0, 256, 256); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(P.shade.p); gl.uniform3fv(P.shade.uSun, s.sun); gl.uniform1f(P.shade.uFloor, FLOOR)
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    if (worn && s.floor) { const u = P.wear; gl.useProgram(u.p); gl.uniform1f(u.uCast, 1); gl.uniform3fv(u.uSun, s.sun); gl.uniform1f(u.uFloor, FLOOR); this.wear(s); gl.bindVertexArray(m.vao) }

    // 3. how thick it is
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.thickFbo); gl.viewport(0, 0, a, b); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(P.thick.p); gl.uniformMatrix4fv(P.thick.uVP, false, vp); gl.uniform3fv(P.thick.uCam, s.cam)
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    gl.disable(gl.BLEND)

    // 4. its far side, with bubbles in between
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.depthFunc(gl.GREATER); gl.clearDepth(0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.backFbo); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(P.back.p); gl.uniformMatrix4fv(P.back.uVP, false, vp); this.faceUniforms(P.back, s)
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    gl.disable(gl.DEPTH_TEST); gl.cullFace(gl.BACK); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1)
    if (s.bubbles > 0) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.insideFbo)
      gl.useProgram(P.bubble.p); this.poseUniforms(P.bubble, s)
      gl.uniformMatrix4fv(P.bubble.uVP, false, vp); gl.uniform3fv(P.bubble.uCam, s.cam); gl.uniform3fv(P.bubble.uKey, s.key); gl.uniform1f(P.bubble.uAmount, s.bubbles)
      gl.bindVertexArray(m.bub); gl.drawElementsInstanced(gl.TRIANGLES, this.sphere.dotIdx.length, gl.UNSIGNED_SHORT, 0, m.bubbles)
    }
    gl.disable(gl.BLEND)
    const bind = (unit, t, mips) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); if (mips) gl.generateMipmap(gl.TEXTURE_2D) }
    bind(1, out.thick); bind(2, out.back, true); bind(3, out.inside); bind(4, this.shadeTex, true)
    if (s.floor) {
      gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.softFbo); gl.viewport(0, 0, 192, 192)
      gl.useProgram(P.soft.p); gl.uniform1i(P.soft.uShade, 4); gl.uniform1f(P.soft.uHigh, s.foot[2])
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.CULL_FACE); bind(6, this.softTex)
    }

    let art = null; if (isLogo(s.shape)) { gl.activeTexture(gl.TEXTURE7); art = this.paint(s.shape, s.art.inks); gl.bindTexture(gl.TEXTURE_2D, art) }
    const colour = u => { gl.uniform1i(u.uPaint, 7); gl.uniform2f(u.uLogo, art ? 1 : isLogo(s.shape) ? 0.3 : 0, m.dense); gl.uniform3fv(u.uColor, s.color); gl.uniform3fv(u.uColorB, s.colorB); gl.uniform3f(u.uBlend, s.bottom, s.height, s.blend); gl.uniform3fv(u.uBg, s.bg); gl.uniform1f(u.uDark, s.dark); gl.uniform1f(u.uClear, s.clear) }
    const mixed = m.bits[s.fill], pieces = mixed ? Math.round(mixed.count * s.amount) : 0
    if (pieces) {
      const B = P.bit; this.bitTarget(out)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.bitFbo); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.useProgram(B.p); this.poseUniforms(B, s); colour(B)
      gl.uniformMatrix4fv(B.uVP, false, vp); gl.uniform3fv(B.uCam, s.cam); gl.uniform3fv(B.uKey, s.key); gl.uniform3fv(B.uSun, s.sun)
      gl.uniform1i(B.uThick, 1); gl.uniform2f(B.uRes, W, H); gl.uniform1f(B.uKind, s.fill === 'sprinkles' ? 2 : 1)
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(mixed.vao); gl.drawElementsInstanced(gl.TRIANGLES, mixed.n, gl.UNSIGNED_SHORT, 0, pieces)
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); bind(5, out.bits)
    }

    // 5. the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND)
    // The floor is the first thing on an empty canvas, so fading it only takes a constant.
    const ground = s.ground ?? 1
    if (ground < 1) { gl.blendColor(0, 0, 0, Math.max(0, ground)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ZERO) } else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (s.floor && ground > 0) {
      const F = P.floor; gl.disable(gl.CULL_FACE)
      gl.useProgram(F.p); colour(F); gl.uniform3fv(F.uColor, s.floorColor); gl.uniformMatrix4fv(F.uVP, false, s.vp); gl.uniform1f(F.uFloor, FLOOR); gl.uniform1i(F.uSoft, 6); gl.uniform4fv(F.uBox, s.floorBox || [-4.6, -3.4, 4.6, 3.4])
      gl.uniform4fv(F.uFoot, s.foot); gl.uniform3fv(F.uFootAt, s.off); gl.uniform2f(F.uYaw, Math.cos(s.yaw), Math.sin(s.yaw))
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.CULL_FACE)
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST)
    const jelly = u => {
      gl.useProgram(u.p); colour(u)
      gl.uniformMatrix4fv(u.uVP, false, s.vp); gl.uniform3fv(u.uCam, s.cam); gl.uniform3fv(u.uKey, s.key); gl.uniform3fv(u.uSun, s.sun)
      gl.uniform2f(u.uRes, w, h); gl.uniform4f(u.uCrop, cx, cy, 1 / W, 1 / H); gl.uniform1i(u.uThick, 1); gl.uniform1i(u.uBack, 2); gl.uniform1i(u.uInside, 3); gl.uniform1i(u.uShade, 4)
      gl.uniform1f(u.uGloss, s.gloss); gl.uniform1f(u.uFloor, FLOOR); this.faceUniforms(u, s)
      gl.uniform1i(u.uBits, 5); gl.uniform1f(u.uHasBits, pieces ? 1 : 0)
    }
    jelly(P.jelly); gl.uniform1f(P.jelly.uIsBall, 0); gl.uniform4fv(P.jelly.uHat, worn && s.wear.find(w => w.rest)?.rest || [0, 0, 0, 0]); gl.uniform4fv(P.jelly.uRims, worn && s.wear.find(w => w.rims)?.rims || [0, 0, 0, 0])
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    if (worn) {
      const u = P.wear; gl.useProgram(u.p); gl.uniform1f(u.uCast, 0); gl.uniform1f(u.uFoot, FLOOR + s.off[1] + s.height * s.pose[3] * s.dims[1] * 0.8)
      gl.uniformMatrix4fv(u.uVP, false, s.vp); gl.uniform3fv(u.uCam, s.cam); gl.uniform3fv(u.uKey, s.key); gl.uniform3fv(u.uSun, s.sun); gl.uniform3fv(u.uBg, s.bg); gl.uniform1f(u.uDark, s.dark); gl.uniform3fv(u.uColor, s.color)
      this.wear(s); gl.disable(gl.CULL_FACE); this.wear(s, true); gl.enable(gl.CULL_FACE)
    }
    if (s.balls.length) {
      jelly(P.ball); gl.bindVertexArray(this.sphere.vao)
      for (const q of s.balls) {
        gl.uniform4f(P.ball.uBall, ...q.at, q.r); gl.uniform2f(P.ball.uBallSquash, 1 / Math.sqrt(q.squash || 1), q.squash || 1)
        gl.uniform1f(P.ball.uIsBall, q.film ? 2 : 1); gl.uniform3fv(P.ball.uColor, q.color)
        gl.drawElements(gl.TRIANGLES, this.sphere.n, gl.UNSIGNED_SHORT, 0)
      }
    }
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
  }

  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
