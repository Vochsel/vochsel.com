import { DataUtils, PerspectiveCamera } from 'three'
import vertex from './anyone.vert?raw'

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
flat in vec4 color;
out vec4 pixel;
void main() {
  float alpha = min(0.999, color.a * exp(-0.5 * dot(uv,uv)));
  if (alpha < 1.0/255.0) discard;
  pixel = vec4(color.rgb*alpha,alpha);
}`

const fullscreen = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(2.0*uv-1.0,0.0,1.0);
}`

// Attenuate detached specks only where both surrounding footprints are
// nearly empty. RGB stays premultiplied. No convolution of the portrait.
const silhouette = `#version 300 es
precision highp float;
uniform sampler2D frame;
uniform float level;
in vec2 uv;
out vec4 pixel;
void main() {
  vec4 c = textureLod(frame, uv, 0.0);
  float a = textureLod(frame, uv, level).a;
  float b = textureLod(frame, uv, level+1.0).a;
  float keep = smoothstep(0.024,0.22,max(a,b));
  pixel = c*keep;
}`

const WIDTH = 4096

type GL = WebGL2RenderingContext

function program(gl: GL, vert: string, frag: string) {
  const p = gl.createProgram()
  if (!p) throw Error('Cannot create a WebGL program')
  for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw Error('Cannot create a shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader) || 'Shader error')
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || 'WebGL link error')
  return p
}

function bufferTexture(gl: GL, unit: number, data: Float32Array | Uint16Array, extra = 0) {
  const length = Math.ceil(data.length / 4 / WIDTH)
  const height = length + extra
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  if (WIDTH > max || height > max) throw Error('This GPU cannot fit the scene')
  const texture = gl.createTexture()
  if (!texture) throw Error('Cannot allocate a texture')
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  const half = data instanceof Uint16Array
  const type = half ? gl.HALF_FLOAT : gl.FLOAT
  // Avoid a second, padded, full-size JS array on memory-constrained devices.
  gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA32F, WIDTH, height)
  const rows = Math.floor(data.length / (WIDTH * 4))
  if (rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDTH, rows, gl.RGBA, type, data)
  const tail = data.subarray(rows * WIDTH * 4)
  if (tail.length) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, rows, tail.length / 4, 1, gl.RGBA, type, tail)
  if (gl.getError() !== gl.NO_ERROR) throw Error('Scene texture upload failed')
  return texture
}

export type SampleFrame = { origin: Float32Array, xyz: Uint16Array, rgba: Uint8Array }
export type Samples = {
  count: number
  sigma: number
  eyes: boolean
  read: (frame: number) => SampleFrame | null
}
export type Scene = {
  count: number
  directional: number
  parentCount?: number
  faceStart?: number
  times: number[]
  config: { space_scale: number, near: number, far: number, marginal_threshold: number }
}

export function samplesFromBuffer(bytes: ArrayBuffer, count: number, sigma: number, frames: number, eyes: boolean): Samples {
  const stride = 12 + (eyes ? 19 : 10) * count
  if (!count || count % 2 || !(sigma > 0) || bytes.byteLength !== frames * stride)
    throw Error('Invalid detail stream')
  return {
    count, sigma, eyes,
    read(frame) {
      const base = frame * stride
      return {
        origin: new Float32Array(bytes.slice(base, base + 12)),
        xyz: new Uint16Array(bytes, base + 12, 3 * count),
        rgba: new Uint8Array(bytes, base + 12 + 6 * count, (eyes ? 13 : 4) * count),
      }
    },
  }
}

export function createRenderer(canvas: HTMLCanvasElement, scene: Scene, data: Float32Array,
  bands: Uint16Array, clean: boolean, samples?: Samples) {
  const context = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: true })
  if (!context) throw Error('WebGL 2 required')
  const gl: GL = context
  const { count, config } = scene
  if (data.length !== count * 20 || bands.length !== Math.max(1, scene.directional) * 64)
    throw Error('Incomplete scene')
  const points = samples?.count ?? 0
  const drawProgram = program(gl, vertex, fragment)
  const post = clean ? program(gl, fullscreen, silhouette) : null
  const uniforms = new Map<string, WebGLUniformLocation | null>()
  function uniform(name: string) {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(drawProgram, name))
    return uniforms.get(name)!
  }
  gl.useProgram(drawProgram)
  gl.uniform1i(uniform('suppressStreaks'), +clean)
  gl.uniform1i(uniform('fixedCount'), count)
  gl.uniform1i(uniform('faceStart'), scene.faceStart ?? scene.parentCount ?? count)
  const extraRow = Math.ceil(count * 5 / WIDTH)
  const rows = Math.ceil(points * 5 / WIDTH)
  const dynamic = new Float32Array(rows * WIDTH * 4)
  const motion = bufferTexture(gl, 0, data, rows)
  const sh = bufferTexture(gl, 1, bands)
  gl.uniform1i(uniform('motion'), 0)
  gl.uniform1i(uniform('sh'), 1)
  gl.uniform1i(uniform('faceOffset'), extraRow * WIDTH)
  const vao = gl.createVertexArray()
  const indices = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, indices)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 0, 0)
  gl.vertexAttribDivisor(0, 1)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const fbo = post ? gl.createFramebuffer() : null
  const target = post ? gl.createTexture() : null
  let width = 0, height = 0

  const ids = new Uint32Array(count + points), depths = new Float32Array(count + points)
  const keys = new Uint32Array(depths.buffer), scratch = new Uint32Array(ids.length)
  const buckets = new Uint32Array(65536)
  const cutoff = Math.sqrt(-2 * Math.log(config.marginal_threshold))
  const near = config.near / config.space_scale, far = config.far / config.space_scale

  // Positive IEEE float depth keys sort as unsigned integers.
  function pass(n: number, src: Uint32Array, dst: Uint32Array, shift: number) {
    buckets.fill(0)
    for (let i = 0; i < n; i++) buckets[(keys[src[i]] >>> shift) & 65535]++
    let index = 0
    for (let k = 65535; k >= 0; k--) {
      const size = buckets[k]
      buckets[k] = index
      index += size
    }
    for (let i = 0; i < n; i++) {
      const id = src[i]
      dst[buckets[(keys[id] >>> shift) & 65535]++] = id
    }
  }


  function detail(frame: number, camera: PerspectiveCamera, start: number, angular: boolean) {
    if (!samples) return start
    const current = samples.read(Math.floor(frame))
    if (!current) return start
    const { eyes, sigma } = samples
    const { origin, xyz, rgba } = current
    const mix = frame % 1
    const next = mix && eyes && frame < scene.times.length - 1 ? samples.read(Math.ceil(frame)) : null
    if (eyes && clean) gl.uniform3fv(uniform('portraitOrigin'), origin)
    const eye = camera.position
    const dx = eye.x - origin[0], dy = eye.y - origin[1], dz = eye.z - origin[2]
    // Fade outside the measured viewing cone, including the back of the head.
    const weight = Math.min(1, Math.max(0, (dz / Math.hypot(dx,dy,dz) - 0.78) / 0.14))
    if (!weight) return start
    const yaw = Math.atan2(dx, dz)
    const pitch = Math.atan2(dy, Math.hypot(dx,dz))
    const side = Math.min(1, Math.abs(yaw) / (Math.PI / 6))
    const above = (1-side) * Math.min(1, Math.max(0, (pitch+0.166)/0.396))
    const weights = angular ? [1-side-above, yaw < 0 ? side : 0, yaw > 0 ? side : 0, above] : [1,0,0,0]
    const m = camera.matrixWorldInverse.elements
    for (let i = 0, j = 0; i < points; i++, j += 20) {
      let alpha = rgba[eyes ? i : 4*i+3]
      if (next) alpha += mix * (next.rgba[i] - alpha)
      if (!alpha) continue
      for (let k = 0; k < 3; k++) {
        let pos = origin[k] + DataUtils.fromHalfFloat(xyz[i*3+k])
        if (next) pos += mix * (next.origin[k] + DataUtils.fromHalfFloat(next.xyz[i*3+k]) - pos)
        dynamic[j+k] = pos
        let value = rgba[4*i+k]
        if (eyes) {
          value = 0
          for (let v = 0; v < 4; v++) {
            const id = points + 3*(v*points+i) + k
            value += weights[v] * (next ? rgba[id] + mix * (next.rgba[id]-rgba[id]) : rgba[id])
          }
        }
        dynamic[j+16+k] = (value/255-0.5)/0.282094792
      }
      dynamic[j+7] = 10000
      dynamic[j+8] = dynamic[j+12] = dynamic[j+14] = sigma * sigma
      dynamic[j+11] = weight * alpha/255
      dynamic[j+15] = -1
      depths[count+i] = -(m[2]*dynamic[j] + m[6]*dynamic[j+1] + m[10]*dynamic[j+2] + m[14])
      if (depths[count+i] > near && depths[count+i] < far) ids[start++] = count+i
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, extraRow, WIDTH, rows, gl.RGBA, gl.FLOAT, dynamic)
    return start
  }

  function resize(w: number, h: number) {
    if (w === width && h === height) return
    canvas.width = width = w
    canvas.height = height = h
    if (!post) return
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, target)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Unable to render at this resolution')
  }

  function draw(camera: PerspectiveCamera, frame: number, w: number, h: number,
                { angular = true, baseline = false, detailOn = true } = {}) {
    const { times, parentCount } = scene
    if (!(frame >= 0 && frame <= times.length - 1)) throw Error('Frame out of range')
    const lo = Math.floor(frame)
    const t = times[lo] + (frame-lo) * (times[Math.ceil(frame)] - times[lo])
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    resize(w,h)
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindVertexArray(vao)
    gl.useProgram(drawProgram)
    gl.enable(gl.BLEND)
    camera.updateMatrixWorld()
    const m = camera.matrixWorldInverse.elements
    let n = 0
    const limit = baseline && parentCount ? parentCount : count
    for (let i = 0, j = 0; i < limit; i++, j += 20) {
      const dt = t - data[j+3]
      if (Math.abs(dt) >= data[j+7] * cutoff || data[j+11] === 0) continue
      const depth = -(m[2]*(data[j]+data[j+4]*dt) + m[6]*(data[j+1]+data[j+5]*dt) +
                      m[10]*(data[j+2]+data[j+6]*dt) + m[14])
      if (depth <= near || depth >= far) continue
      depths[i] = depth
      ids[n++] = i
    }
    gl.uniform3f(uniform('portraitOrigin'), 0, 0, 0)
    if (detailOn && !baseline) n = detail(frame, camera, n, angular)
    pass(n, ids, scratch, 0)
    pass(n, scratch, ids, 16)
    gl.bufferData(gl.ARRAY_BUFFER, ids.subarray(0,n), gl.DYNAMIC_DRAW)
    gl.uniformMatrix4fv(uniform('view'), false, m)
    gl.uniform3fv(uniform('eye'), camera.position.toArray())
    gl.uniform2f(uniform('viewport'), w,h)
    gl.uniform1f(uniform('focal'), h / (2*Math.tan(camera.fov*Math.PI/360)))
    gl.uniform1f(uniform('time'), t)
    gl.uniform1i(uniform('angular'), +angular)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    if (post) {
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindVertexArray(null)
      gl.activeTexture(gl.TEXTURE2)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.useProgram(post)
      gl.uniform1i(gl.getUniformLocation(post, 'frame'), 2)
      gl.uniform1f(gl.getUniformLocation(post, 'level'), Math.max(1, Math.log2(h/38)))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return n
  }

  function dispose() {
    gl.deleteBuffer(indices)
    gl.deleteVertexArray(vao)
    gl.deleteFramebuffer(fbo)
    for (const tex of [motion, sh, target]) gl.deleteTexture(tex)
    gl.deleteProgram(post)
    gl.deleteProgram(drawProgram)
  }
  return { draw, dispose }
}
