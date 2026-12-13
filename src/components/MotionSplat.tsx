import { useEffect, useRef, useState } from 'react'
import type { mountPortrait } from '../motion/portrait'

type Player = Awaited<ReturnType<typeof mountPortrait>>
type Mode = 'loading' | 'ready' | 'video' | 'error'
const button = 'flex size-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + (seconds % 60).toFixed(1).padStart(4, '0')
}

// Keep playback on one timeline. The movie is visible while the worker is
// decoding, then provides the clock and speech for the interactive scene.
export default function MotionSplat({ src, name }: { src: string, name: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<Player | null>(null)
  const [mode, setMode] = useState<Mode>('loading')
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [face, setFace] = useState(false)
  const [muted, setMuted] = useState(true)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const ready = mode === 'ready'

  useEffect(() => {
    const media = video.current!
    const surface = canvas.current!
    const controller = new AbortController()
    let raf = 0
    let disposed = false
    let last = -1
    setMode('loading')
    setProgress(0)
    setFace(false)

    function release() {
      api.current?.dispose()
      api.current = null
    }
    function fallback() {
      if (disposed) return
      controller.abort()
      release()
      setMode(media.error ? 'error' : 'video')
    }
    function tick() {
      const now = media.currentTime
      // The camera can still move when the time slider is paused.
      try { api.current?.draw(now) } catch { fallback() }
      const frame = Math.round(now * 36)
      if (frame !== last) {
        last = frame
        setTime(now)
      }
      raf = requestAnimationFrame(tick)
    }
    async function start() {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      if ((!attempt && saveData) || !window.WebGL2RenderingContext || !window.DecompressionStream) return fallback()
      if (!surface.getContext('webgl2', { antialias: false, depth: false })) return fallback()
      try {
        const { mountPortrait } = await import('../motion/portrait')
        if (controller.signal.aborted) return
        const player = await mountPortrait(surface, src + '/scene.v2.json', controller.signal, setProgress)
        if (controller.signal.aborted) return player.dispose()
        api.current = player
        setDuration(player.duration)
        player.draw(media.currentTime)
        setMode('ready')
      } catch (error) {
        if (controller.signal.aborted) return
        console.warn('Playing the 4D movie instead', error)
        fallback()
      }
    }

    surface.addEventListener('webglcontextlost', fallback)
    tick()
    void start()
    return () => {
      disposed = true
      controller.abort()
      surface.removeEventListener('webglcontextlost', fallback)
      cancelAnimationFrame(raf)
      release()
    }
  }, [src, attempt])

  useEffect(() => {
    const media = video.current!
    // Metadata may already have arrived while React was mounting the route.
    if (Number.isFinite(media.duration)) setDuration(media.duration)
    if (!reduced && !document.hidden) {
      void media.play().then(() => setPlaying(!media.paused)).catch(() => {})
    }
    function pauseIfHidden() { if (document.hidden) media.pause() }
    document.addEventListener('visibilitychange', pauseIfHidden)
    return () => {
      document.removeEventListener('visibilitychange', pauseIfHidden)
      media.pause()
    }
  }, [src, reduced])

  function togglePlayback() {
    const media = video.current!
    if (media.paused) void media.play().catch(() => setPlaying(false))
    else media.pause()
  }

  function seek(value: number) {
    const media = video.current!
    media.pause()
    media.currentTime = value
    setTime(value)
    api.current?.draw(value)
  }

  function sound() {
    const media = video.current!
    media.muted = !media.muted
    setMuted(media.muted)
  }

  return (
    <div className="absolute inset-0 overflow-hidden [container-type:size] bg-[radial-gradient(ellipse_at_50%_38%,#515052,#151617_84%)]">
      <video
        ref={video} className={`absolute inset-0 m-auto aspect-[4/5] w-full max-w-[80cqh] object-contain [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)] ${ready ? 'opacity-0' : ''}`}
        playsInline loop muted={muted} preload="auto"
        src={src + '/portrait.mp4'} poster={src + '/cover.webp'}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onDurationChange={e => { if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration) }}
        onError={() => setMode('error')}
        aria-label="Curls, an AI-generated talking portrait" />
      <canvas
        key={attempt} ref={canvas} aria-label="Animated Gaussian splat of Curls. Drag to orbit or pinch to zoom."
        className={`absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing ${ready ? '' : 'pointer-events-none opacity-0'}`} />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/50 to-transparent px-4 pb-10 pt-4 font-mono text-xs text-gray-200 md:px-6">
        <div aria-live="polite" aria-atomic="true">
          {mode === 'loading' && <span aria-live="off">loading 4D · {progress}%</span>}
          {mode === 'video' && 'video preview'}
          {mode === 'error' && "couldn't load the clip"}
          {ready && <>drag to orbit<span className="hidden md:inline"> · scroll or pinch to zoom</span></>}
        </div>
        {ready && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/20 bg-black/30 px-1 backdrop-blur-md">
            <button type="button" className={button + ' w-auto px-3'} onClick={() => { api.current?.frame(!face); setFace(!face) }}>
              {face ? 'reset' : 'face'}
            </button>
            <button className={button} aria-label="Zoom in" onClick={() => api.current?.zoom(0.75)}>＋</button>
            <button className={button} aria-label="Zoom out" onClick={() => api.current?.zoom(1 / 0.75)}>−</button>
          </div>
        )}
        {mode === 'video' && (
          <button className="pointer-events-auto rounded-full border border-white/30 bg-black/25 px-3 py-2 hover:bg-black/40"
            onClick={() => setAttempt(n => n + 1)}>try 4D · 59 MB</button>
        )}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pb-4 pt-16 md:px-7 md:pb-6">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">{name}</h2>
          <span className="rounded border border-white/25 px-1.5 py-0.5 font-mono text-[11px] text-gray-100">4D</span>
        </div>
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/20 bg-black/40 px-1.5 py-1 backdrop-blur-xl sm:gap-3 sm:px-2">
          <button type="button" className={button} aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlayback}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d={playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3.5v17L21 12z'} />
            </svg>
          </button>
          <input aria-label="Animation time" aria-valuetext={clock(time) + ' of ' + clock(duration)}
            min="0" max={duration} step={1/36} value={time} type="range"
            disabled={!duration} onChange={e => seek(e.currentTarget.valueAsNumber)}
            className="h-9 min-w-0 flex-1 cursor-pointer accent-white" />
          <span className="whitespace-nowrap pl-1 font-mono text-[11px] tabular-nums text-white sm:text-xs">
            {clock(time)}<span className="text-gray-400"> / {clock(duration)}</span>
          </span>
          <button type="button" className={button} aria-label={muted ? 'Unmute' : 'Mute'} onClick={sound}>
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d="M3 9h4l5-4v14l-5-4H3z" />
              <path d={muted ? 'm16 9 6 6m-6 0 6-6' : 'M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14'} />
            </svg>
          </button>
        </div>
        <p className="sr-only">Voxel’s been working on Gaussian splats. See these curls? Try getting every single one to move.</p>
      </div>
    </div>
  )
}
