import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Gaussian splat embed for blog posts. Expects <src>.spz next to <src>.json, where the json
// says how to stand the splat up: viewer = R (x - center), scaled so the person is ~1.7 m tall.
//
// Splats are heavy (3-18 MB each, a WebGL context and a sort worker per viewer), so nothing loads
// until the reader clicks, and only one viewer runs at a time: starting another one freezes the
// previous one into a still image and frees its GPU memory. Until then the reader sees <src>.webp, a
// still of the splat from the camera it starts at, so loading doesn't jump.

type SplatMeta = { center: [number, number, number]; rotation: number[][]; height: number; splats: number; faceY?: number; faceDistance?: number }
export type Mounted = {
  splats: number
  frame: (face: boolean) => void
  zoom: (factor: number) => void
  snapshot: () => string
  dispose: () => void
}

let active: { stop: () => void } | null = null

export function Splat({
  src,
  label,
  caption,
  aspect = '4 / 5',
  poster = `${src}.webp`,
}: {
  src: string
  label?: string
  caption?: ReactNode
  aspect?: string
  poster?: string | null
}) {
  const stage = useRef<HTMLDivElement>(null)
  const api = useRef<Mounted | null>(null)
  const self = useRef<{ stop: () => void }>({ stop: () => {} })
  const token = useRef(0)
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [still, setStill] = useState<string | null>(null)
  const [size, setSize] = useState<string>('')
  const [splats, setSplats] = useState(0)
  const [face, setFace] = useState(false)
  const [posterOk, setPosterOk] = useState(true)

  useEffect(() => {
    let alive = true
    fetch(`${src}.spz`, { method: 'HEAD' })
      .then((r) => {
        const n = Number(r.headers.get('content-length'))
        if (alive && n) setSize(`${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`)
      })
      .catch(() => {})
    return () => {
      alive = false
      token.current++
      api.current?.dispose()
      api.current = null
      if (active === self.current) active = null
    }
  }, [src])

  const stop = () => {
    token.current++ // cancels a load still in flight
    const m = api.current
    api.current = null
    if (m) {
      setStill(m.snapshot())
      m.dispose()
    }
    setState('idle')
    setFace(false)
  }
  self.current.stop = stop

  const start = () => {
    const el = stage.current
    if (!el || state === 'loading' || state === 'ready') return
    if (active && active !== self.current) active.stop()
    active = self.current
    setState('loading')
    const t = ++token.current
    mount(el, src, () => token.current === t)
      .then((m) => {
        if (token.current !== t) return m.dispose()
        api.current = m
        setSplats(m.splats)
        setState('ready')
      })
      .catch((err) => {
        console.error(err)
        if (token.current === t) setState('error')
      })
  }

  const toggleFace = () => {
    api.current?.frame(!face)
    setFace(!face)
  }

  const status = {
    idle: '',
    loading: 'loading…',
    ready: `${Math.round(splats / 1000)}k splats · drag to orbit · pinch to zoom`,
    error: "couldn't load splat",
  }[state]

  return (
    <figure className="not-prose my-8">
      <div
        ref={stage}
        className="relative w-full touch-pan-y overflow-hidden rounded-sm bg-gray-950 [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:cursor-grab"
        style={{ aspectRatio: aspect, background: 'radial-gradient(ellipse at 50% 40%, #2a2a2e, #0b0b0d 70%)' }}
      >
        {state !== 'ready' && (still || (poster && posterOk)) && (
          <img
            src={still ?? poster!}
            alt={label ? `${label}, a 3D splat` : ''}
            loading="lazy"
            onError={() => !still && setPosterOk(false)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
        {(state === 'idle' || state === 'error') && (
          <button
            type="button"
            onClick={start}
            className="group absolute inset-0 z-10 flex cursor-pointer items-end justify-end p-3 font-mono text-xs transition-colors hover:bg-white/5"
          >
            <span className="rounded-full border border-white/30 bg-black/50 px-3 py-1 text-white backdrop-blur-sm transition-colors group-hover:bg-white/20">
              {still ? '▶ resume 3D' : '▶ load 3D'}
              {size && <span className="text-gray-400"> · {size}</span>}
            </span>
          </button>
        )}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between font-mono text-xs text-gray-300">
          <span>{label}</span>
          {state === 'ready' && (
            <button
              type="button"
              onClick={toggleFace}
              className="pointer-events-auto rounded-full border border-white/25 bg-white/10 px-3 py-0.5 transition-colors hover:bg-white/20"
            >
              {face ? 'body' : 'face'}
            </button>
          )}
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 right-12 z-20 font-mono text-[11px] text-gray-400">{status}</div>
        {state === 'ready' && (
          <div className="absolute bottom-3 right-3 z-20 flex flex-col overflow-hidden rounded-md border border-white/25 bg-white/10 font-mono text-sm text-gray-200">
            <button type="button" aria-label="zoom in" onClick={() => api.current?.zoom(0.7)} className="h-7 w-7 transition-colors hover:bg-white/20">+</button>
            <button type="button" aria-label="zoom out" onClick={() => api.current?.zoom(1 / 0.7)} className="h-7 w-7 border-t border-white/25 transition-colors hover:bg-white/20">−</button>
          </div>
        )}
      </div>
      <figcaption className="mt-2 flex items-baseline justify-between gap-4 text-sm text-gray-500">
        <span>{caption}</span>
        <a
          href={`${src}.spz`}
          download={`${src.split('/').pop()}.spz`}
          className="shrink-0 font-mono text-xs text-gray-400 underline-offset-2 transition-colors hover:text-gray-700 hover:underline"
        >
          ↓ .spz{size && ` · ${size}`}
        </a>
      </figcaption>
    </figure>
  )
}

export function Video({ src, caption }: { src: string; caption?: ReactNode }) {
  return (
    <figure className="not-prose my-8">
      <video
        className="site-media w-full"
        src={src}
        poster={src.replace(/\.mp4$/, '.jpg')}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
      />
      {caption && <figcaption className="mt-2 text-sm text-gray-500">{caption}</figcaption>}
    </figure>
  )
}

export function Figure({ src, alt, caption }: { src: string; alt: string; caption?: ReactNode }) {
  return (
    <figure className="not-prose my-8">
      <img className="site-media w-full" src={src} alt={alt} loading="lazy" />
      {caption && <figcaption className="mt-2 text-sm text-gray-500">{caption}</figcaption>}
    </figure>
  )
}

// A sticky outline of the post's steps, floating in the left margin on wide screens. Each step points at a
// heading id (rehype-slug), and the one you're reading is highlighted.
export function Journey({ steps }: { steps: { id: string; title: string; note?: string }[] }) {
  // progress is a fractional step index: 3.4 means 40% of the way through step 3 towards step 4
  const [progress, setProgress] = useState(-1)
  const [show, setShow] = useState(false)
  const [fill, setFill] = useState(0)
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight * 0.35 // the reading line
      const tops = steps.map((step) => document.getElementById(step.id)?.getBoundingClientRect().top ?? Infinity)
      const article = document.querySelector('article')?.getBoundingClientRect()
      tops.push(article ? article.bottom - window.innerHeight * 0.65 : Infinity) // the end of the post
      let p = -1
      for (let i = 0; i < steps.length; i++) {
        if (tops[i] <= line) p = i + Math.min(1, Math.max(0, (line - tops[i]) / Math.max(1, tops[i + 1] - tops[i])))
      }
      // A short last section can run out of scroll room before it reaches the reading line.
      setProgress(article && article.bottom <= window.innerHeight ? steps.length : p)
      setShow(tops[0] < window.innerHeight * 0.9)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [steps])

  // turn the fractional index into a height down the line, dot to dot
  useEffect(() => {
    const items = list.current ? [...list.current.querySelectorAll<HTMLElement>(':scope > li')] : []
    if (!items.length || progress < 0) return setFill(0)
    const dot = (i: number) => (i < items.length ? items[i].offsetTop + 11 : list.current!.offsetHeight)
    const i = Math.floor(progress)
    setFill(dot(i) + (progress - i) * (dot(i + 1) - dot(i)))
  }, [progress, show])

  const at = Math.min(Math.floor(progress), steps.length - 1)
  return createPortal(
    <nav
      aria-label="The journey"
      className={`fixed top-24 z-30 hidden w-52 transition-opacity duration-300 min-[1400px]:block ${show ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      style={{ left: 'calc(50% - 28rem - 13rem - 1.5rem)' }}
    >
      <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-gray-400">The journey</div>
      <ol ref={list} className="relative border-l border-gray-200 dark:border-gray-700">
        <span
          aria-hidden
          className="absolute -left-px top-0 w-[2px] -translate-x-[0.5px] bg-gray-900 dark:bg-white"
          style={{ height: fill }}
        />
        {steps.map((step, i) => (
          <li key={step.id} className="relative pb-4 pl-4 last:pb-0">
            <span
              className={`absolute -left-[5px] top-[7px] h-[9px] w-[9px] rounded-full border-2 transition-colors ${
                i === at ? 'border-gray-900 bg-gray-900 dark:border-white dark:bg-white'
                  : i < at ? 'border-gray-900 bg-white dark:border-white dark:bg-gray-900'
                  : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-900'}`}
            />
            <a
              href={`#${step.id}`}
              aria-current={i === at ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault()
                const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                document.getElementById(step.id)?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' })
                history.replaceState(null, '', `#${step.id}`)
              }}
              className={`block text-sm leading-snug transition-colors ${
                i === at ? 'font-medium text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'}`}
            >
              {step.title}
            </a>
            {step.note && <div className="mt-0.5 font-mono text-[11px] text-gray-400">{step.note}</div>}
          </li>
        ))}
      </ol>
    </nav>,
    document.body,
  )
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="not-prose my-8 grid gap-4 sm:grid-cols-2 [&>figure]:my-0">{children}</div>
}

export async function mount(el: HTMLDivElement, src: string, alive: () => boolean): Promise<Mounted> {
  const [THREE, { OrbitControls }, { SparkRenderer, SplatMesh }] = await Promise.all([
    import('three'),
    import('three/examples/jsm/controls/OrbitControls.js'),
    import('@sparkjsdev/spark'),
  ])
  const meta: SplatMeta = await (await fetch(`${src}.json`)).json()

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  el.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  // radial sort is the most stable under rotation (Spark's default, set explicitly)
  scene.add(new SparkRenderer({ renderer, sortRadial: true }))
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.6
  controls.autoRotate = true
  controls.autoRotateSpeed = 1.5
  // Zoom with a pinch (touch, or a trackpad, which sends ctrl+wheel), ⌘/ctrl-scroll or the buttons.
  // A plain scroll wheel still scrolls the page: the capture listener below keeps it from the controls.
  controls.zoomToCursor = true
  controls.minDistance = 0.3
  controls.maxDistance = 7
  const wheelGate = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation() }
  el.addEventListener('wheel', wheelGate, { capture: true })
  let zoomTo: number | null = null // distance the +/- buttons ease towards
  controls.addEventListener('start', () => { controls.autoRotate = false; zoomTo = null })

  const R = meta.rotation
  const holder = new THREE.Group()
  holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(
    R[0][0], R[0][1], R[0][2], 0,
    R[1][0], R[1][1], R[1][2], 0,
    R[2][0], R[2][1], R[2][2], 0,
    0, 0, 0, 1,
  ))
  holder.scale.setScalar(1.7 / meta.height)
  const mesh = new SplatMesh({ url: `${src}.spz` })
  mesh.position.set(...meta.center).negate()
  holder.add(mesh)
  scene.add(holder)
  await mesh.initialized

  // Full-body defaults. Portrait crops supply their own framing.
  const frame = (face: boolean) => {
    const y = face ? (meta.faceY ?? 0.73) : 0
    const dir = camera.position.clone().sub(controls.target).setY(0).normalize()
    controls.target.set(0, y, 0)
    const d = face ? (meta.faceDistance ?? 0.9) : 4.2
    const fit = meta.faceDistance ? Math.max(1, 0.8 * el.clientHeight / Math.max(1, el.clientWidth)) : 1
    camera.position.copy(dir.multiplyScalar(Math.min(controls.maxDistance, d * fit))).setY(y + 0.05)
    controls.update()
  }
  camera.position.set(0, 0.1, 4.2)
  frame(false)

  // Spark sorts splats back-to-front in a worker, a few frames behind the camera. Spin faster
  // than that and you draw with a stale order (popping, see-through patches). So cap how far
  // the view direction can turn per second; damping carries the rest of a flick over later frames.
  const MAX_TURN = 1.6 // rad/s, ~90°/s
  const lastDir = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const noTurn = new THREE.Quaternion()
  const resetTurn = () => lastDir.copy(camera.position).sub(controls.target).normalize()
  resetTurn()
  let lastT = performance.now()
  const limitTurn = () => {
    const now = performance.now()
    const dt = Math.min((now - lastT) / 1000, 0.1)
    lastT = now
    const offset = camera.position.clone().sub(controls.target)
    dir.copy(offset).normalize()
    const angle = lastDir.angleTo(dir)
    const max = MAX_TURN * dt
    if (angle > max) {
      turn.setFromUnitVectors(lastDir, dir)
      noTurn.identity().slerp(turn, max / angle)
      dir.copy(lastDir).applyQuaternion(noTurn)
      camera.position.copy(controls.target).addScaledVector(dir, offset.length())
      camera.lookAt(controls.target)
    }
    lastDir.copy(dir)
  }
  const setFrame = frame
  const frameAndReset = (face: boolean) => { zoomTo = null; setFrame(face); resetTurn() }
  const zoom = (factor: number) => {
    const d = zoomTo ?? camera.position.distanceTo(controls.target)
    zoomTo = Math.min(controls.maxDistance, Math.max(controls.minDistance, d * factor))
    controls.autoRotate = false
  }

  const resize = () => {
    const { width, height } = el.getBoundingClientRect()
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  resize()

  let visible = true
  const vis = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
  vis.observe(el)
  renderer.setAnimationLoop(() => {
    if (!visible || !alive()) { lastT = performance.now(); return }
    if (zoomTo !== null) {
      const offset = camera.position.clone().sub(controls.target)
      const d = offset.length() + (zoomTo - offset.length()) * 0.2
      camera.position.copy(controls.target).addScaledVector(offset.normalize(), d)
      if (Math.abs(d - zoomTo) < 1e-3) zoomTo = null
    }
    controls.update()
    limitTurn()
    renderer.render(scene, camera)
  })

  return {
    splats: meta.splats,
    frame: frameAndReset,
    zoom,
    snapshot() {
      renderer.render(scene, camera) // read back in the same task as the draw: no preserveDrawingBuffer needed
      return renderer.domElement.toDataURL('image/png') // png keeps the transparent background
    },
    dispose() {
      renderer.setAnimationLoop(null)
      el.removeEventListener('wheel', wheelGate, { capture: true })
      ro.disconnect()
      vis.disconnect()
      controls.dispose()
      mesh.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
