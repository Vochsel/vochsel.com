import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { mount, type Mounted } from '../components/Splat'
import { gallerySplats, SPLAT_BASE } from '../data/splats'

const MotionSplat = lazy(() => import('../components/MotionSplat'))

// A full-screen gallery of the best splats from the splatting-humans post and after.
// One viewer at a time: picking another splat disposes the current one first.
export default function Splats() {
  const { id } = useParams()
  const navigate = useNavigate()
  const current = gallerySplats.find((s) => s.id === id) ?? gallerySplats[0]
  const src = `${SPLAT_BASE}/${current.id}`

  const stage = useRef<HTMLDivElement>(null)
  const api = useRef<Mounted | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [splats, setSplats] = useState(0)
  const [size, setSize] = useState('')
  const [face, setFace] = useState(false)

  useEffect(() => {
    document.title = `${current.name}${current.motion ? ' 4D' : ''} · splat people · vochsel`
  }, [current])

  useEffect(() => {
    if (current.motion) return
    const el = stage.current
    if (!el) return
    let alive = true
    setState('loading')
    setFace(false)
    setSize('')
    fetch(`${src}.spz`, { method: 'HEAD' })
      .then((r) => {
        const n = Number(r.headers.get('content-length'))
        if (alive && n) setSize(`${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`)
      })
      .catch(() => {})
    mount(el, src, () => alive)
      .then((m) => {
        if (!alive) return m.dispose()
        api.current = m
        setSplats(m.splats)
        setState('ready')
        ;(window as unknown as { __splat?: Mounted }).__splat = m // for grabbing poster stills
      })
      .catch((err) => {
        console.error(err)
        if (alive) setState('error')
      })
    return () => {
      alive = false
      const debug = window as unknown as { __splat?: Mounted }
      if (debug.__splat === api.current) delete debug.__splat
      api.current?.dispose()
      api.current = null
    }
  }, [src, current.motion])

  // arrow keys step through the gallery
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      const i = gallerySplats.indexOf(current)
      const next = gallerySplats[(i + (e.key === 'ArrowRight' ? 1 : -1) + gallerySplats.length) % gallerySplats.length]
      navigate(`/splats/${next.id}`, { replace: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, navigate])

  // The files are on another origin (R2), where <a download> just opens the file: fetch it and save the blob.
  const [saving, setSaving] = useState<number | null>(null)
  const download = async () => {
    setSaving(0)
    try {
      const res = await fetch(`${src}.spz`)
      const total = Number(res.headers.get('content-length')) || 0
      const reader = res.body!.getReader()
      const parts: Uint8Array[] = []
      let got = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value)
        got += value.length
        if (total) setSaving(Math.round((got / total) * 100))
      }
      const url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: 'application/octet-stream' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `${current.name}.spz`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (err) {
      console.error(err)
      window.open(`${src}.spz`) // fall back to opening the file
    } finally {
      setSaving(null)
    }
  }

  const toggleFace = () => {
    api.current?.frame(!face)
    setFace(!face)
  }

  return (
    <div className="flex min-h-[100svh] flex-col bg-[#0b0b0d] text-gray-200 md:h-[100svh] md:flex-row md:overflow-hidden">
      <aside className="order-2 flex flex-col gap-5 p-5 md:order-1 md:w-80 md:shrink-0 md:overflow-y-auto md:border-r md:border-white/10">
        <div>
          <Link to="/" className="font-mono text-xs text-gray-500 transition-colors hover:text-gray-300">← vochsel</Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">splat people</h1>
          {current.motion ? (
            <p className="mt-2 text-sm leading-relaxed text-gray-400">
              {current.note} I turned one AI portrait into a talking clip, then used{' '}
              <a className="text-gray-200 underline decoration-gray-600 underline-offset-2 hover:decoration-gray-300" href="https://4danyone.github.io/">4DAnyone</a>{' '}
              to generate 24 views. Six of them helped refine her face and track her eyes in 3D.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-gray-400">
              Each of these started as one AI-generated image. Nobody here was scanned, and most of them don't exist.
              A video model orbits the image, and the orbit gets trained into a 3D Gaussian splat.
            </p>
          )}
          <p className="mt-2 text-sm leading-relaxed text-gray-400">
            {current.motion ? 'The original static splats are in the ' : "How it works (and everything that didn't) is in the "}
            <Link to="/blog/splatting-humans" className="text-gray-200 underline decoration-gray-600 underline-offset-2 hover:decoration-gray-300">blog post</Link>.
            The code is on{' '}
            <a href="https://github.com/Vochsel/splat-people" className="text-gray-200 underline decoration-gray-600 underline-offset-2 hover:decoration-gray-300">GitHub</a>.
          </p>
        </div>
        <nav aria-label="Splats" className="order-first -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:order-none md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {gallerySplats.map((s) => (
            <Link
              key={s.id}
              to={`/splats/${s.id}`}
              replace
              aria-label={s.motion ? s.name + ' 4D animation' : s.name}
              aria-current={s.id === current.id ? 'page' : undefined}
              className={`group relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-sm border transition-colors md:w-auto ${
                s.id === current.id ? 'border-white/70' : 'border-white/10 hover:border-white/40'}`}
              style={{ background: 'radial-gradient(ellipse at 50% 40%, #2a2a2e, #0b0b0d 75%)' }}
            >
              <img src={s.motion ? `${SPLAT_BASE}/${s.motion}/cover.webp` : `${SPLAT_BASE}/${s.id}.webp`} alt="" loading="lazy" className="h-full w-full scale-[1.35] object-cover" />
              {s.motion && (
                <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  ▶ 4D
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 font-mono text-[11px] text-gray-200">
                {s.name}
              </span>
            </Link>
          ))}
        </nav>
        <p className="mt-auto font-mono text-[11px] leading-relaxed text-gray-400">
          {current.motion ? <>4D research demo · WebGL 2 · synthetic voice and portrait. </> :
            <>Rendered in the browser with <a href="https://sparkjs.dev" className="hover:text-gray-400">Spark</a>. </>}
          Inspired by <a href="https://splat-human.vk.land" className="hover:text-gray-400">VoxelKei's Splat Human</a>.
        </p>
      </aside>

      <main
        className="relative order-1 h-[72svh] touch-none md:order-2 md:h-auto md:flex-1"
        style={{ background: 'radial-gradient(ellipse at 50% 40%, #2a2a2e, #0b0b0d 70%)' }}
      >
        {current.motion ? (
          <Suspense fallback={<img src={`${SPLAT_BASE}/${current.motion}/cover.webp`} alt="" className="h-full w-full object-contain" />}>
            <MotionSplat key={current.id} src={`${SPLAT_BASE}/${current.motion}`} name={current.name} />
          </Suspense>
        ) : (
          <>
            <div
              ref={stage}
              key={src}
              className="absolute inset-0 [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:h-full [&>canvas]:w-full [&>canvas]:cursor-grab"
            >
              {state !== 'ready' && (
                <img
                  src={`${src}.webp`}
                  alt={`${current.name}, a 3D splat`}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                />
              )}
            </div>

            <div className="pointer-events-none absolute left-5 top-5 font-mono text-xs text-gray-400">
              <span className="hidden sm:inline">
              {state === 'loading' && 'loading…'}
              {state === 'error' && "couldn't load this splat"}
              {state === 'ready' && `${Math.round(splats / 1000)}k splats · drag to orbit · pinch or ⌘-scroll to zoom`}
              </span>
              <span className="sm:hidden">{state === 'ready' ? `${Math.round(splats / 1000)}k splats` : state === 'loading' ? 'loading…' : "couldn't load"}</span>
            </div>
            {state === 'ready' && (
              <div className="absolute right-5 top-5 flex gap-2 font-mono text-xs">
                <button type="button" onClick={toggleFace} className="rounded-full border border-white/25 bg-white/10 px-3 py-1 transition-colors hover:bg-white/20">
                  {face ? 'body' : 'face'}
                </button>
                <button type="button" aria-label="zoom in" onClick={() => api.current?.zoom(0.7)} className="h-7 w-7 rounded-full border border-white/25 bg-white/10 transition-colors hover:bg-white/20">+</button>
                <button type="button" aria-label="zoom out" onClick={() => api.current?.zoom(1 / 0.7)} className="h-7 w-7 rounded-full border border-white/25 bg-white/10 transition-colors hover:bg-white/20">−</button>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-3xl font-semibold tracking-tight text-white md:text-4xl">{current.name}</div>
                <div className="mt-1 text-sm text-gray-400">{current.note}</div>
              </div>
              <button
                type="button"
                onClick={download}
                disabled={saving !== null}
                className="pointer-events-auto shrink-0 rounded-full border border-white/30 bg-white/10 px-4 py-2 font-mono text-xs text-white transition-colors hover:bg-white/20 disabled:cursor-wait"
              >
                {saving === null ? `↓ download .spz${size ? ` · ${size}` : ''}` : `downloading… ${saving}%`}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
