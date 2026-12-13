import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadClip } from './load'
import { createRenderer } from './render'

// Curls was fitted with world y up. Frame the speaking face and keep the
// camera orbit centred just behind the eyes.
export function portraitCamera(camera: PerspectiveCamera, target: Vector3, phase: number, unit: number,
                               distanceScale = 1, heightOffset = 0) {
  const yaw = -0.455 * Math.sin(phase)
  const rise = (1 - Math.cos(phase)) / 2
  const distance = unit * (1.64 - 0.36 * rise) * distanceScale
  target.set(0.006 * unit, (1.455 + 0.051 * rise + heightOffset) * unit, 0.087 * unit)
  camera.position.copy(target)
  camera.position.x += distance * Math.sin(yaw)
  camera.position.z += distance * Math.cos(yaw)
  camera.position.y += distance * (0.045 + 0.062 * Math.sin(phase + 0.5))
  camera.lookAt(target)
}

export async function mountPortrait(canvas: HTMLCanvasElement, manifest: string, signal: AbortSignal,
                                    progress: (percent: number) => void) {
  const { scene, data, bands, samples, fps } = await loadClip(manifest, signal, progress)
  if (signal.aborted) throw signal.reason
  const renderer = createRenderer(canvas, scene, data, bands, true, samples)
  const camera = new PerspectiveCamera(20)
  const controls = new OrbitControls(camera, canvas)
  const unit = 1 / scene.config.space_scale
  const last = scene.times.length - 1
  controls.minDistance = 0.48 * unit
  controls.maxDistance = 3.15 * unit
  controls.minPolarAngle = 0.83
  controls.maxPolarAngle = 2.06
  controls.enablePan = false
  controls.rotateSpeed = 0.65
  controls.zoomSpeed = 0.75

  let follow = true, dirty = true, previous = -1
  const invalidate = () => { dirty = true }
  const stopCamera = () => { follow = false }
  const observer = new ResizeObserver(invalidate)
  observer.observe(canvas)
  controls.addEventListener('start', stopCamera)
  controls.addEventListener('change', invalidate)

  function draw(seconds: number) {
    const frame = Math.max(0, Math.min(last, Math.round(seconds * fps * 2) / 2))
    if (!dirty && frame === previous) return
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    if (follow) {
      // Match the preview's 4:5 framing, even in a narrower container.
      const fit = Math.max(1, 0.8 * height / width)
      camera.fov = 360 / Math.PI * Math.atan(fit * Math.tan(Math.PI / 18))
      portraitCamera(camera, controls.target, 2 * Math.PI * frame / last, unit)
    }
    // Bound fragment work on high-DPI displays, particularly on phones.
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(1_950_000 / (width * height)))
    renderer.draw(camera, frame, Math.round(width * density), Math.round(height * density))
    previous = frame
    dirty = false
  }

  function zoom(factor: number) {
    stopCamera()
    camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target)
    controls.update()
  }

  function frame(close: boolean) {
    follow = !close
    if (close) {
      camera.fov = 20
      controls.target.set(0.007 * unit, 1.53 * unit, 0.132 * unit)
      camera.position.copy(controls.target)
      camera.position.z += unit * Math.max(0.98, 0.49 * canvas.clientHeight / Math.max(1, canvas.clientWidth))
      controls.update()
    }
    invalidate()
  }

  function dispose() {
    observer.disconnect()
    controls.dispose()
    renderer.dispose()
  }
  return { draw, frame, zoom, dispose, count: scene.count, duration: scene.times.length / fps }
}
