import { samplesFromBuffer, type Samples, type Scene } from './render'

export type Clip = {
  scene: Scene
  fps: number
  data: Float32Array
  bands: Uint16Array
  samples?: Samples
}

type Transfer = Omit<Clip, 'samples'> & {
  eyes?: { count: number, sigma: number }
  samples: ArrayBuffer | null
}

export function loadClip(root: string, signal: AbortSignal, progress: (percent: number) => void) {
  return new Promise<Clip>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' })
    function stop() {
      signal.removeEventListener('abort', abort)
      worker.terminate()
    }
    function abort() {
      stop()
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    worker.onerror = event => {
      stop()
      reject(Error(event.message || '4D worker error'))
    }
    worker.onmessage = (event: MessageEvent<Transfer | { error: string } | { progress: number }>) => {
      const message = event.data
      if ('progress' in message) return progress(message.progress)
      stop()
      if ('error' in message) return reject(Error(message.error))
      try {
        const { eyes, samples, scene, fps, data, bands } = message
        const extra = eyes && samples ?
          samplesFromBuffer(samples, eyes.count, eyes.sigma, scene.times.length, true) : undefined
        resolve({ scene, fps, data, bands, samples: extra })
      } catch (e) { reject(e) }
    }
    worker.postMessage(new URL(root, document.baseURI).href.replace(/\/$/, ''))
  })
}
