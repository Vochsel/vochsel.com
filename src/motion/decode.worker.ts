// Off-thread decoder for experiments/anim4d/pack_web.py. Only render data
// crosses the worker boundary. Terminating the worker cancels in-flight GETs.
import { DataUtils } from 'three'
import type { Scene } from './render'

type Manifest = {
  format: string
  frames: number
  faceStart?: number
  fps: number
  count: number
  directional: number
  config: Scene['config']
  minimum: number[]
  step: number[]
  eyes?: { count: number, sigma: number }
}

function motion(bytes: Uint8Array, meta: Manifest) {
  const { count, minimum, step } = meta
  const data = new Float32Array(count * 20)
  // The first four coordinates use uniform 16-bit quantization. This avoids
  // losing precision in the face when y is far from the world origin.
  for (let k = 0; k < 4; k++) {
    const at = 2 * k * count
    for (let i = 0; i < count; i++) {
      const q = bytes[at+i] | (bytes[at+count+i] << 8)
      data[20*i+k] = minimum[k] + q * step[k]
    }
  }
  const fields = [4,5,6,7,8,9,10,12,13,14,16,17,18]
  fields.forEach((k, index) => {
    const at = (8 + 2*index) * count
    const scale = k >= 8 && k <= 14 ? 1/2048 : 1
    for (let i = 0; i < count; i++) {
      data[20*i+k] = scale * DataUtils.fromHalfFloat(bytes[at+i] | (bytes[at+count+i] << 8))
    }
  })
  let row = 0
  for (let i = 0; i < count; i++) {
    data[20*i+11] = bytes[34*count+i] / 255
    data[20*i+15] = bytes[35*count+i] ? row++ : -1
  }
  if (row !== meta.directional) throw Error('Mismatched color rows')
  return data
}

function lighting(bytes: Uint8Array, rows: number) {
  const bands = new Uint16Array(Math.max(rows, 1) * 64)
  for (let first = 0; first < rows; first += 32768) {
    const n = Math.min(32768, rows-first)
    const scale = new Uint16Array(bytes.buffer, first * 47, n)
    const values = new Int8Array(bytes.buffer, first * 47 + 2*n, 45*n)
    for (let i = 0, k = 0; i < n; i++) {
      const step = DataUtils.fromHalfFloat(scale[i])
      for (let j = 0; j < 15; j++) {
        const at = 64*(first+i) + j*4
        for (let c = 0; c < 3; c++) bands[at+c] = DataUtils.toHalfFloat(values[k++] * step)
      }
    }
  }
  return bands
}

function detail(bytes: Uint8Array, count: number, frames: number) {
  const stride = 12 + count * 19
  const result = new Uint8Array(stride * frames)
  for (let f = 0; f < frames; f++) {
    const base = f * stride
    result.set(bytes.subarray(base, base + 12), base)
    const xyz = new Uint16Array(result.buffer, base + 12, 3 * count)
    const at = base + 12
    for (let axis = 0; axis < 3; axis++) {
      let prev = 0
      const offset = at + 2 * axis * count
      for (let i = 0; i < count; i++) {
        prev += bytes[offset+i] | (bytes[offset+count+i] << 8)
        xyz[i*3+axis] = prev
      }
    }
    result.set(bytes.subarray(at + 6*count, at + 7*count), at + 6*count)
    for (let v = 0; v < 4; v++) {
      const pos = at + (7 + v*3)*count
      let r = 0, g = 0, b = 0
      for (let i = 0; i < count; i++) {
        r += bytes[pos+i]
        g += bytes[pos+count+i]
        b += bytes[pos+count*2+i]
        result[pos+3*i] = r + g
        result[pos+3*i+1] = g
        result[pos+3*i+2] = b + g
      }
    }
  }
  return result.buffer
}

async function decode(manifest: string) {
  const response = await fetch(manifest)
  if (!response.ok) throw Error('Missing animation manifest')
  const meta: Manifest = await response.json()
  const { count, frames, directional, fps, config, eyes } = meta
  const valid = (v: number, max: number) => Number.isInteger(v) && v >= 1 && v <= max
  if (meta.format !== 'splat-motion/1' || !valid(count, 2_000_000) ||
    !valid(directional + 1, count + 1) || !valid(frames, 3600) || !(fps > 0 && fps <= 240) ||
    (meta.faceStart !== undefined && !valid(meta.faceStart + 1, count + 1)) ||
    !(config.space_scale > 0) || !(config.marginal_threshold > 0 && config.marginal_threshold < 1) ||
    ![meta.minimum, meta.step].every(a => a.length === 4 && a.every(Number.isFinite)) ||
    (eyes && (!valid(eyes.count, 100000) || eyes.count%2 || !(eyes.sigma > 0)))) throw Error('Invalid scene manifest')

  const eyeSize = eyes ? frames * (12 + 19*eyes.count) : 0
  const total = 36*count + 47*directional + eyeSize
  if (total > 160_000_000) throw Error('Scene is too large')
  let received = 0, percent = -1
  async function download(name: string, size: number) {
    const res = await fetch(new URL(name + '.bin', manifest))
    if (!res.ok || !res.body) throw Error('Missing ' + name + ' stream')
    const reader = res.body.pipeThrough(new DecompressionStream('gzip')).getReader()
    const buffer = new Uint8Array(size)
    let written = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer.set(value, written)
      written += value.length
      received += value.length
      const next = Math.floor(received / total * 99)
      if (next !== percent) postMessage({ progress: percent = next })
    }
    if (written !== size) throw Error('Truncated ' + name + ' stream')
    return buffer
  }
  const [data, bands, samples] = await Promise.all([
    download('motion', 36*count).then(bytes => motion(bytes, meta)),
    download('sh', 47*directional).then(bytes => lighting(bytes, directional)),
    eyes ? download('eyes', eyeSize).then(bytes => detail(bytes, eyes.count, frames)) : null,
  ])
  const times = Array.from({ length: frames }, (_, i) => i / fps)
  const scene: Scene = { config, count, directional, times, faceStart: meta.faceStart }
  const transfer = [data.buffer, bands.buffer]
  if (samples) transfer.push(samples)
  postMessage({ scene, data, bands, samples, eyes, fps }, { transfer })
}

self.onmessage = (event: MessageEvent<string>) => {
  decode(event.data).catch(e => postMessage({ error: e instanceof Error ? e.message : 'Could not decode animation' }))
}
