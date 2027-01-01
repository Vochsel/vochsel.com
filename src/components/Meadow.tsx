import { useEffect, useRef, useState } from 'react'
import captions from '../data/meadowChecks.json'

const path = 'https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/blog/walking-into-a-photo/v1/'
const film = path + 'meadow-linkedin-share.mp4'
const small = path + 'meadow-720.mp4'
const portable = path + 'meadow.html'

const muted = 'text-gray-600 dark:text-gray-400'
const tab = 'min-h-11 border-b-2 border-transparent px-1 text-sm text-gray-500 hover:text-gray-900 focus-visible:outline-offset-2 aria-pressed:border-current aria-pressed:font-medium aria-pressed:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100 dark:aria-pressed:text-white'
const control = 'inline-flex min-h-10 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium hover:bg-gray-100 focus-visible:outline-offset-2 disabled:opacity-40 dark:hover:bg-gray-800'

function Download({ href, label, children }: { href: string; label?: string; children: string }) {
  return (
    <a href={href} download aria-label={label} className="flex min-h-10 shrink-0 items-center gap-2 underline decoration-gray-300 underline-offset-4 dark:decoration-gray-600">
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M10 2v11m-4-4 4 4 4-4M2.5 13v4h15v-4" />
      </svg>
      {children}
    </a>
  )
}

function useVisiblePlayback() {
  const player = useRef<HTMLVideoElement>(null)
  const resume = useRef(false)
  const restore = useRef<number | null>(null)

  useEffect(() => {
    const video = player.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const dataSaver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    let visible = false
    resume.current = !dataSaver && !reduced.matches && video.currentTime === 0 && !video.ended
    const rememberPause = () => {
      if (visible && restore.current === null) resume.current = false
    }
    const onPlay = () => { resume.current = true }
    const onMotion = () => { if (reduced.matches) video.pause() }
    if (!('IntersectionObserver' in window)) return
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.45
      if (!visible) video.pause()
      else if (resume.current && !reduced.matches) void video.play().catch(() => {})
    }, { threshold: [0, 0.45] })
    watch.observe(video)
    reduced.addEventListener('change', onMotion)
    video.addEventListener('pause', rememberPause)
    video.addEventListener('play', onPlay)
    return () => {
      watch.disconnect()
      reduced.removeEventListener('change', onMotion)
      video.removeEventListener('pause', rememberPause)
      video.removeEventListener('play', onPlay)
    }
  }, [])

  return { player, resume, restore }
}

export function MeadowPlayer() {
  const { player, resume, restore } = useVisiblePlayback()
  const [hq, setHq] = useState(false)
  const [failed, setFailed] = useState(false)
  const [stalled, setStalled] = useState(false)

  function changePrint(retry = false) {
    const video = player.current!
    if (restore.current === null) {
      resume.current = !video.paused
      restore.current = video.currentTime
    }
    setFailed(false)
    setStalled(false)
    const high = retry ? hq : !hq
    setHq(high)
    video.preload = 'auto'
    video.src = (high ? film : small) + (retry ? '?retry=1' : '')
    video.load()
  }

  function ready() {
    const video = player.current!
    if (restore.current === null) return
    video.currentTime = restore.current
    restore.current = null
    if (resume.current) void video.play().catch(() => {})
  }

  return (
    <figure id="the-film" className="not-prose my-7 scroll-mt-20">
      <video
        ref={player} className="site-media aspect-video w-full" src={small}
        poster={path + 'poster.jpg'} preload="none" muted controls playsInline
        aria-label="Thirty-second silent film. A walk, the source photograph, 121 iterations, a comparison and a turn towards the mountains in wireframe."
        onStalled={e => {
          const v = e.currentTarget
          if (v.readyState < 2 && (v.seeking || !v.paused || restore.current !== null)) setStalled(true)
        }}
        onPlaying={() => setStalled(false)} onCanPlay={() => setStalled(false)}
        onLoadedMetadata={ready} onError={() => { restore.current = null; setFailed(true) }}
      >
        <a href={film}>Open the film</a>
      </video>
      {(failed || stalled) && (
        <p role="status" className="mt-2 text-sm">
          {failed ? 'The film could not play.' : 'The film is taking a while to load.'}{' '}
          <button type="button" className="underline" onClick={() => changePrint(true)}>Retry</button>
        </p>
      )}
      <figcaption className="mt-1 flex items-center justify-between gap-3 text-sm">
        <span className={muted}>Silent film · 30 seconds</span>
        <button type="button" aria-pressed={hq} aria-label="High quality 1080p film" onClick={() => changePrint()}
          title={hq ? 'Switch to 720p' : 'Switch to 1080p'} className="flex min-h-11 items-center gap-2">
          <span className={muted}>{hq ? '1080p' : '720p'}</span>
          <span className={'rounded border px-1.5 py-0.5 text-xs font-medium ' + (hq ? 'border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-950' : 'border-gray-300 dark:border-gray-600')}>HQ</span>
        </button>
      </figcaption>
      <div className="flex flex-wrap gap-x-7 text-sm">
        <Download href={film}>Download MP4 · 1080p · 71 MB</Download>
        <Download href={portable}>Download 3D scene · HTML · 34 MB</Download>
      </div>
    </figure>
  )
}

const turntables = [
  { subject: 'trees', title: 'Spruce, beech and birch', size: 11 },
  { subject: 'barn', title: 'Hay barn', size: 4 },
  { subject: 'grass', title: 'Grass and wildflowers', size: 11 },
  { subject: 'mountains', title: 'Limestone ridge', size: 4 },
]

function Turntable({ subject, title, size }: typeof turntables[number]) {
  const { player } = useVisiblePlayback()
  const stem = path + 'turn-' + subject
  return (
    <figure className="min-w-0">
      <video
        ref={player} className="site-media aspect-square w-full" width={720} height={720}
        src={stem + '.mp4'} poster={stem + '.jpg'} aria-label={title + ', 12-second turntable'}
        muted loop playsInline controls preload="none"
      >
        <a href={stem + '.mp4'}>Watch the turntable</a>
      </video>
      <figcaption className={'mt-1 flex items-center justify-between gap-3 text-sm ' + muted}>
        <span>{title}</span>
        <Download href={stem + '-hq.mp4'} label={'Download ' + title + ' as a 720 × 720 MP4'}>
          {'MP4 · ' + size + ' MB'}
        </Download>
      </figcaption>
    </figure>
  )
}

export function MeadowTurntables() {
  // The article loads after the browser has tried to follow the fragment.
  useEffect(() => {
    if (location.hash === '#turntables') {
      document.getElementById('turntables')?.scrollIntoView({ behavior: 'instant' })
    }
  }, [])

  return (
    <div className="not-prose my-7 grid gap-4 sm:grid-cols-2">
      {turntables.map(item => <Turntable key={item.subject} {...item} />)}
    </div>
  )
}

// Coordinates in the uncropped 1688 × 932 reference. Use one transform
// for both layers. Clipping the outer element keeps the seam in screen space.
const details = [
  { name: 'Whole photo', x: 844, y: 466, zoom: 1, note: 'Try lining up the two roof ridges and then look at the clouds.' },
  { name: 'Hill', x: 261, y: 248, zoom: 3.3, note: 'The gaps between the trunks along the crest were getting lost.' },
  { name: 'Sheds', x: 545, y: 400, zoom: 5.6, note: 'The narrow strip of shade under the eaves makes quite a difference.' },
  { name: 'Crag', x: 1153, y: 286, zoom: 5.2, note: 'The top of the rock is close. Follow the pale bits down the face and the cracks go their own way.' },
  { name: 'Trees', x: 1441, y: 360, zoom: 3.7, note: 'Look at the lighter tree on the right and the shape of the growth in front of it.' },
  { name: 'Grass', x: 516, y: 750, zoom: 2.6, note: 'I can still pick my grass quite easily. Look at the way the blades clump together.' },
]

export function MeadowCompare() {
  const [view, setView] = useState(details[0])
  const [split, setSplit] = useState(50)
  const crop = {
    width: view.zoom * 100 + '%', height: view.zoom * 100 + '%', maxWidth: 'none',
    left: (0.5 - view.zoom * view.x / 1688) * 100 + '%',
    top: (0.5 - view.zoom * view.y / 932) * 100 + '%',
  }
  const badge = 'rounded-sm bg-black/65 px-2 py-1 text-xs font-medium text-white'
  return (
    <figure className="not-prose my-7">
      <div role="group" aria-label="Choose a detail" className="mb-3 flex flex-wrap justify-between gap-x-1 border-b border-gray-200 dark:border-gray-700">
        {details.map(d => (
          <button type="button" key={d.name} className={tab + ' max-sm:text-xs'} aria-pressed={view === d}
            onClick={() => { setView(d); setSplit(50) }}>
            {d.name}
          </button>
        ))}
      </div>
      <div className="site-media relative isolate aspect-[1688/932] w-full select-none overflow-hidden">
        <img className="absolute" style={crop} src={path + 'render.webp'} alt="Finished 3D render at the photograph position" loading="lazy" draggable={false} />
        <div className="absolute inset-0" style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}>
          <img className="absolute" style={crop} src={path + 'photo.webp'} alt="Original photograph of two timber sheds in an alpine meadow" loading="lazy" draggable={false} />
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-x-3 top-3 flex justify-between">
          <span className={badge + (split < 28 ? ' invisible' : '')}>Photo</span>
          <span className={badge + (split > 72 ? ' invisible' : '')}>3D</span>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#fff] shadow" style={{ left: split + '%' }}>
          <span className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fff] text-gray-950 shadow">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 7 4 11l4 4m6-8 4 4-4 4" />
            </svg>
          </span>
        </div>
        <input
          type="range" min={0} max={100} value={split} onChange={event => setSplit(Number(event.currentTarget.value))}
          aria-label={'Compare the photograph and render. ' + view.name}
          aria-valuetext={split + '% photograph, ' + (100 - split) + '% 3D'}
          className="peer absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
        <span aria-hidden className="pointer-events-none absolute inset-0 peer-focus-visible:ring-2 peer-focus-visible:ring-inset peer-focus-visible:ring-blue-500" />
      </div>
      <figcaption className={'mt-2 text-sm ' + muted} aria-live="polite">{view.note}</figcaption>
    </figure>
  )
}

const fps = 8
const landmarks = [
  [1, 'Blockout'], [2, 'Barns'], [9, 'Clouds'], [13, 'Firs'], [19, 'Blades'], [23, 'Flowers'],
  [53, 'Hillside'], [65, 'Branches'], [71, 'Leaf light'], [93, 'Bounce light'], [98, 'Lens'],
  [101, 'Weathering'], [121, 'Final'],
] as const

export function MeadowChecks() {
  const video = useRef<HTMLVideoElement>(null)
  const pending = useRef<number | null>(null)
  const playWhenReady = useRef(false)
  const [requested, setRequested] = useState(false)
  const [prepared, setPrepared] = useState(false)
  const [step, setStep] = useState(1)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(false)
  const end = captions.length

  function jump(index: number) {
    const v = video.current!
    v.pause()
    playWhenReady.current = false
    setStep(index)
    if (v.readyState === 0) {
      setRequested(true)
      pending.current = index
    } else v.currentTime = (index - 0.5) / fps
  }

  function play() {
    const v = video.current!
    if (v.readyState === 0) {
      setRequested(true)
      playWhenReady.current = true
      return
    }
    if (v.paused) {
      if (step === end) v.currentTime = 0
      pending.current = null
      void v.play().catch(e => { if (e.name !== 'AbortError') setError(true) })
    } else v.pause()
  }

  useEffect(() => {
    const v = video.current!
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !saveData) setRequested(true)
      if (!entry.isIntersecting) {
        playWhenReady.current = false
        v.pause()
      }
    })
    watch.observe(v)
    return () => watch.disconnect()
  }, [])

  // Scrubbing can otherwise start and cancel a range request on every
  // seek. Fetch the 4.7 MB archive once when it comes into view.
  useEffect(() => {
    if (!requested) return
    const v = video.current!
    const abort = new AbortController()
    let local = ''
    const timeout = window.setTimeout(() => abort.abort(), 20000)
    const source = path + 'checks.mp4'
    let active = true
    fetch(source, { signal: abort.signal })
      .then(response => {
        if (!response.ok) throw Error('Archive unavailable')
        return response.blob()
      })
      .then(blob => {
        if (!active) return
        local = URL.createObjectURL(blob)
        v.src = local
      })
      .catch(() => {
        // A native video element can still stream if fetch was blocked.
        if (active) v.src = source
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      active = false
      window.clearTimeout(timeout)
      abort.abort()
      if (local) URL.revokeObjectURL(local)
    }
  }, [requested])

  useEffect(() => {
    if (!running) return
    const v = video.current!
    let next = 0
    function tick() {
      if (v.paused) return
      setStep(Math.min(end, Math.floor(v.currentTime * fps) + 1))
      next = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(next)
  }, [running, end])

  return (
    <figure className="not-prose my-7">
      <video
        className="site-media aspect-video w-full" ref={video} muted playsInline preload="auto"
        poster={path + 'start.webp'} aria-label="All 121 saved 3D renders in order"
        onPlay={() => setRunning(true)} onPause={() => setRunning(false)} onEnded={() => setStep(end)}
        onLoadedMetadata={() => {
          setPrepared(true)
          const v = video.current!
          if (pending.current !== null) {
            v.currentTime = (pending.current - 0.5) / fps
            pending.current = null
          }
          if (playWhenReady.current) {
            playWhenReady.current = false
            void v.play().catch(() => {})
          }
        }} onError={() => setError(true)}
      />
      {requested && !prepared && !error && <p role="status" className={'mt-1 text-sm ' + muted}>Loading the 121 renders…</p>}
      {error ? <a className="text-sm underline" href={path + 'checks.mp4'}>Open all the checks as a video</a> : (
        <>
          <div className="mt-2 flex items-center gap-1 text-sm sm:gap-3">
            <button type="button" className={control} onClick={play} aria-label={running ? 'Pause build' : 'Play build'}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden>
                <path d={running ? 'M4 2h4v14H4zm6 0h4v14h-4z' : 'M4 2l12 7-12 7z'} />
              </svg>
            </button>
            <input className="h-10 min-w-0 flex-1 cursor-ew-resize accent-gray-800 dark:accent-gray-200" type="range"
              aria-label="Build checkpoint" min={1} max={end} step={1} value={step}
              aria-valuetext={step + ' of ' + end + '. ' + captions[step - 1]}
              onChange={event => jump(Number(event.currentTarget.value))} />
            <span className="w-[4.7rem] text-right tabular-nums">{step} / {end}</span>
            <button type="button" className={control} disabled={step <= 1} aria-label="Previous check" onClick={() => jump(step - 1)}>←</button>
            <button type="button" className={control} disabled={step >= end} aria-label="Next check" onClick={() => jump(step + 1)}>→</button>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-sm">
            <span className={'min-h-10 min-w-[14rem] flex-1 ' + muted}>{captions[step - 1]}</span>
            <select className="max-w-full cursor-pointer rounded-sm border border-gray-300 bg-transparent p-1.5 text-sm dark:border-gray-600" aria-label="Jump to a stage" value=""
              onChange={event => { if (event.currentTarget.value) jump(Number(event.currentTarget.value)) }}>
              <option value="" disabled>Jump to a stage</option>
              {landmarks.map(([n, title]) => <option key={n} value={n}>{n} · {title}</option>)}
            </select>
          </div>
        </>
      )}
    </figure>
  )
}
