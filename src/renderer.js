import { SHAPES, meshSteps, gradient, sphereMesh } from './shapes.js'
import { N } from './lattice.js'
import * as S from './shaders.js'

const FLOOR = -1
export { FLOOR }

function program(gl, vs, fs, feedback) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s)
  }
  if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error((gl.getAttachedShaders(p) || []).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p))
  const u = { p }
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(p, i).name
    u[n] = gl.getUniformLocation(p, n)
  }
  return u
}

const cache = {}
const making = {}
// Works on a shape for a few milliseconds; true once it is finished.
export function prepareShape(name, budget = 5) {
  if (cache[name]) return true
  const steps = making[name] ||= meshSteps(SHAPES[name].f), end = performance.now() + budget
  do { const r = steps.next(); if (r.done) { finish(name, r.value); return true } } while (performance.now() < end)
  return false
}
export function shapeData(name) {
  prepareShape(name, Infinity)
  return cache[name]
}
function finish(name, { fine, coarse }) {
  const s = SHAPES[name]
  // A few air bubbles, well inside.
  const bubbles = []; let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  while (bubbles.length < 34 * 4) {
    const p = [rnd() * 2.4 - 1.2, rnd() * 2.2 - 1.1, rnd() * 2 - 1]
    if (s.f(...p) < -0.24) bubbles.push(...p, 0.011 + 0.026 * rnd() ** 3)
  }
  // Places for glitter and sprinkles: under the skin, spread out, clear of the face.
  const scatter = (count, gap, size, lo, hi, tries) => {
    const at = [], turn = []
    for (let i = 0; i < tries && at.length < count * 4; i++) {
      const p = [rnd() * 2.8 - 1.4, rnd() * 2.6 - 1.3, rnd() * 2.2 - 1.1], d = s.f(...p); if (d > -0.05) continue
      const deep = -d / Math.max(0.35, Math.hypot(...gradient(s.f, ...p))); if (deep < lo || deep > hi) continue
      if (p[2] > -0.1 && ((p[0] - s.face.x) / (s.face.eye + 0.27)) ** 4 + ((p[1] - s.face.y + 0.04) / 0.31) ** 4 < 1) continue
      let near = false; for (let k = 0; k < at.length && !near; k += 4) near = (at[k] - p[0]) ** 2 + (at[k + 1] - p[1]) ** 2 + (at[k + 2] - p[2]) ** 2 < gap * gap
      if (near) continue
      const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z)
      at.push(...p, size * (0.75 + 0.5 * rnd())); turn.push(r * Math.cos(a), r * Math.sin(a), z, rnd() * 0.999)
    }
    return { at: new Float32Array(at), turn: new Float32Array(turn), count: at.length / 4 }
  }
  cache[name] = { ...s, fine, coarse, bubbles: new Float32Array(bubbles), bits: { glitter: scatter(260, 0.085, 0.028, 0.035, 0.42, 9000), sprinkles: scatter(110, 0.17, 0.026, 0.1, 0.5, 9000) } }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('This browser cannot draw the jelly (WebGL 2 is missing).')
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw the jelly.')
    this.p = {
      skin: program(gl, S.skinVert, S.nullFrag, ['oPos', 'oNrm']),
      thick: program(gl, S.meshVert, S.thickFrag),
      back: program(gl, S.meshVert, S.backFrag),
      bubble: program(gl, S.bubbleVert, S.bubbleFrag),
      bit: program(gl, S.bitVert, S.bitFrag),
      shade: program(gl, S.shadeVert, S.shadeFrag),
      floor: program(gl, S.floorVert, S.floorFrag),
      jelly: program(gl, S.meshVert, S.jellyFrag),
      ball: program(gl, S.ballVert, S.jellyFrag),
    }
    this.tf = gl.createTransformFeedback()
    this.field = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_3D, this.field)
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA32F, N, N, N)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.NEAREST)
    this.shapes = {}
    this.empty = gl.createVertexArray()
    this.sphere = this.makeSphere()
    this.shadeTex = this.target(256, 256, gl.RGBA16F, true)
    this.shadeFbo = this.fbo([this.shadeTex])
    this.size = [0, 0]
  }

  buffer(data, usage) {
    const gl = this.gl, b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage ?? gl.STATIC_DRAW)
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
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW)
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
    const pos = this.buffer(m.pos), nrm = this.buffer(m.nrm), out = this.buffer(m.count * 24, gl.DYNAMIC_COPY)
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
    return this.shapes[name] = { bits, src, vao, out, bub, count: m.count, n: m.idx.length, bubbles: d.bubbles.length / 4 }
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
    const gl = this.gl
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    const a = Math.max(2, Math.ceil(w * 0.6)), b = Math.max(2, Math.ceil(h * 0.6))
    if (this.size[0] === a && this.size[1] === b) return
    if (this.thick) {
      for (const t of [this.thick, this.back, this.inside]) gl.deleteTexture(t)
      for (const f of [this.thickFbo, this.backFbo, this.insideFbo]) gl.deleteFramebuffer(f)
      gl.deleteRenderbuffer(this.depth)
    }
    this.size = [a, b]
    this.thick = this.target(a, b, gl.RGBA16F); this.back = this.target(a, b, gl.RGBA16F, true); this.inside = this.target(a, b, gl.RGBA8)
    this.depth = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, a, b)
    this.thickFbo = this.fbo([this.thick]); this.backFbo = this.fbo([this.back, this.inside], this.depth); this.insideFbo = this.fbo([this.inside])
  }

  // Only needed once something is mixed into the jelly. Full size, so small pieces stay crisp.
  bitTarget(w, h) {
    const gl = this.gl
    if (this.bitSize?.[0] === w && this.bitSize[1] === h) return
    if (this.bits) { gl.deleteTexture(this.bits); gl.deleteFramebuffer(this.bitFbo); gl.deleteRenderbuffer(this.bitDepth) }
    this.bitSize = [w, h]; gl.activeTexture(gl.TEXTURE5); this.bits = this.target(w, h, gl.RGBA16F)
    this.bitDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.bitDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
    this.bitFbo = this.fbo([this.bits], this.bitDepth)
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

  draw(s) {
    const gl = this.gl, P = this.p, m = this.shape(s.shape), [w, h] = [this.canvas.width, this.canvas.height], [a, b] = this.size
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, this.field)
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RGBA, gl.FLOAT, s.fieldData)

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

    // 3. how thick it is
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.thickFbo); gl.viewport(0, 0, a, b); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(P.thick.p); gl.uniformMatrix4fv(P.thick.uVP, false, s.vp); gl.uniform3fv(P.thick.uCam, s.cam)
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    gl.disable(gl.BLEND)

    // 4. its far side, with bubbles in between
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.depthFunc(gl.GREATER); gl.clearDepth(0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.backFbo); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(P.back.p); gl.uniformMatrix4fv(P.back.uVP, false, s.vp); this.faceUniforms(P.back, s)
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
    gl.disable(gl.DEPTH_TEST); gl.cullFace(gl.BACK); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1)
    if (s.bubbles > 0) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.insideFbo)
      gl.useProgram(P.bubble.p); this.poseUniforms(P.bubble, s)
      gl.uniformMatrix4fv(P.bubble.uVP, false, s.vp); gl.uniform3fv(P.bubble.uCam, s.cam); gl.uniform3fv(P.bubble.uKey, s.key); gl.uniform1f(P.bubble.uAmount, s.bubbles)
      gl.bindVertexArray(m.bub); gl.drawElementsInstanced(gl.TRIANGLES, this.sphere.dotIdx.length, gl.UNSIGNED_SHORT, 0, m.bubbles)
    }
    gl.disable(gl.BLEND)
    const bind = (unit, t, mips) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); if (mips) gl.generateMipmap(gl.TEXTURE_2D) }
    bind(1, this.thick); bind(2, this.back, true); bind(3, this.inside); bind(4, this.shadeTex, true)

    const colour = u => { gl.uniform3fv(u.uColor, s.color); gl.uniform3fv(u.uColorB, s.colorB); gl.uniform3f(u.uBlend, s.bottom, s.height, s.blend); gl.uniform3fv(u.uBg, s.bg); gl.uniform1f(u.uDark, s.dark); gl.uniform1f(u.uClear, s.clear) }
    const mixed = m.bits[s.fill], pieces = mixed ? Math.round(mixed.count * s.amount) : 0
    if (pieces) {
      const B = P.bit; this.bitTarget(w, h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bitFbo); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.useProgram(B.p); this.poseUniforms(B, s); colour(B)
      gl.uniformMatrix4fv(B.uVP, false, s.vp); gl.uniform3fv(B.uCam, s.cam); gl.uniform3fv(B.uKey, s.key); gl.uniform3fv(B.uSun, s.sun)
      gl.uniform1i(B.uThick, 1); gl.uniform2f(B.uRes, w, h); gl.uniform1f(B.uKind, s.fill === 'sprinkles' ? 2 : 1)
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(mixed.vao); gl.drawElementsInstanced(gl.TRIANGLES, mixed.n, gl.UNSIGNED_SHORT, 0, pieces)
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); bind(5, this.bits)
    }

    // 5. the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (s.floor) {
      const F = P.floor; gl.disable(gl.CULL_FACE)
      gl.useProgram(F.p); colour(F); gl.uniform3fv(F.uColor, s.floorColor); gl.uniformMatrix4fv(F.uVP, false, s.vp); gl.uniform1f(F.uFloor, FLOOR); gl.uniform1i(F.uShade, 4)
      gl.uniform4fv(F.uFoot, s.foot); gl.uniform3fv(F.uFootAt, s.off); gl.uniform2f(F.uYaw, Math.cos(s.yaw), Math.sin(s.yaw))
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.CULL_FACE)
    }
    gl.enable(gl.DEPTH_TEST)
    const jelly = u => {
      gl.useProgram(u.p); colour(u)
      gl.uniformMatrix4fv(u.uVP, false, s.vp); gl.uniform3fv(u.uCam, s.cam); gl.uniform3fv(u.uKey, s.key); gl.uniform3fv(u.uSun, s.sun)
      gl.uniform2f(u.uRes, w, h); gl.uniform1i(u.uThick, 1); gl.uniform1i(u.uBack, 2); gl.uniform1i(u.uInside, 3); gl.uniform1i(u.uShade, 4)
      gl.uniform1f(u.uGloss, s.gloss); gl.uniform1f(u.uFloor, FLOOR); this.faceUniforms(u, s)
      gl.uniform1i(u.uBits, 5); gl.uniform1f(u.uHasBits, pieces ? 1 : 0)
    }
    jelly(P.jelly); gl.uniform1f(P.jelly.uIsBall, 0)
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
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
