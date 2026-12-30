import { useEffect, useRef, useState } from 'react'

const root = '/blog/unpicking-a-photo/'

// Frame numbers in the 60 fps print. The website video runs at 30 fps.
const closeUps = [
  ['Glasses', 388], ['Collar', 591], ['Scarf', 766], ['Cuff', 941],
  ['Denim', 1090], ['Side', 1303], ['Toe', 1396], ['Portrait', 1572],
] as const

type FilmProps = { src: string; label: string; caption: string }

export function StudyFilm({ src, label, caption }: FilmProps) {
  const player = useRef<HTMLVideoElement>(null)
  const resume = useRef(true)
  const [selected, setSelected] = useState<number | null>(null)
  const hasCloseUps = src === 'astra-details'

  function showFrame(frame: number) {
    const video = player.current
    if (!video) return
    resume.current = false
    video.pause()
    video.currentTime = frame / 60
    const bounds = video.getBoundingClientRect()
    if (bounds.top < 64 || bounds.bottom > window.innerHeight) {
      video.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    setSelected(frame)
  }

  useEffect(() => {
    const video = player.current
    if (!video || !('IntersectionObserver' in window)) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    resume.current = !reduce.matches

    // Pause videos off screen. Leave them paused if the reader paused them.
    const onPause = () => { if (visible) resume.current = false }
    const onPlay = () => { resume.current = true }
    const onPreference = () => {
      if (reduce.matches) {
        resume.current = false
        video.pause()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.45
      if (!visible) video.pause()
      else if (resume.current && !reduce.matches) void video.play().catch(() => {})
    }, { threshold: [0, 0.45] })
    observer.observe(video)
    video.addEventListener('pause', onPause)
    video.addEventListener('play', onPlay)
    reduce.addEventListener('change', onPreference)
    return () => {
      observer.disconnect()
      video.removeEventListener('pause', onPause)
      video.removeEventListener('play', onPlay)
      reduce.removeEventListener('change', onPreference)
    }
  }, [])

  return (
    <figure className="not-prose my-8">
      <video
        ref={player}
        src={root + src + '.mp4'}
        poster={root + src + '.jpg'}
        className="site-media aspect-video w-full"
        aria-label={label}
        preload={hasCloseUps ? 'metadata' : 'none'}
        onPlay={() => setSelected(null)}
        onSeeked={event => {
          if (selected !== null && Math.abs(event.currentTarget.currentTime - selected / 60) > 0.05) {
            setSelected(null)
          }
        }}
        muted controls loop playsInline
      >
        <a href={root + src + '.mp4'}>Open the video</a>
      </video>
      {hasCloseUps && (
        <div role="group" aria-label="Pause on a close-up" className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {closeUps.map(([name, frame]) => (
            <button
              key={frame}
              type="button"
              aria-pressed={selected === frame}
              aria-label={'Pause on ' + name.toLowerCase()}
              onClick={() => showFrame(frame)}
              className="group min-w-0 text-xs text-gray-500 focus-visible:outline-offset-2 aria-pressed:font-medium aria-pressed:text-gray-950 dark:aria-pressed:text-white"
            >
              <img
                src={root + 'frame-' + frame + '.webp'} width={320} height={180} loading="lazy" alt=""
                className="site-media mb-1.5 w-full group-hover:opacity-80 group-aria-pressed:ring-2 group-aria-pressed:ring-current group-aria-pressed:ring-offset-1 dark:ring-offset-gray-950"
              />
              {name}
            </button>
          ))}
        </div>
      )}
      <figcaption className="mt-2 text-sm text-gray-500 dark:text-gray-400">{caption}</figcaption>
    </figure>
  )
}

const views = [
  { id: 'collar', name: 'Collar', note: 'The hanging ring became a pair of linked rings held by folded denim tabs. You can see the snap just to the left.' },
  { id: 'scarf', name: 'Scarf', note: 'The two ends of the scarf now have different patterns. Watch the lettering and the band on the shorter end.' },
  { id: 'pocket', name: 'Pocket', note: 'The bar across the pocket gave way to the same dark links as the collar. The grain runs with each piece of denim.' },
  { id: 'loafer', name: 'Loafer', note: 'The new grain breaks up the reflection over the toe. The light catches the creases across the leather.' },
]

export default function GarmentComparison() {
  const [view, setView] = useState(views[0])
  const [split, setSplit] = useState(45)
  const path = root + view.id
  return (
    <figure className="not-prose my-8">
      <div role="group" aria-label="Choose a garment detail" className="mb-3 flex justify-between gap-1 border-b border-gray-200 text-sm dark:border-gray-700">
        {views.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item}
            onClick={() => setView(item)}
            className="-mb-px min-h-11 flex-1 cursor-pointer border-b-2 border-transparent text-gray-500 hover:text-gray-900 focus-visible:outline-offset-2 aria-pressed:border-current aria-pressed:font-medium aria-pressed:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100 dark:aria-pressed:text-white"
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="site-media relative isolate aspect-[3/2] w-full overflow-hidden">
        <img
          src={path + '-astra.webp'} width={1440} height={960} loading="lazy" draggable={false}
          alt={view.name + ' in the new Astra 6.3 render'}
          className="absolute inset-0 h-full w-full"
        />
        <img
          src={path + '-refit.webp'} width={1440} height={960} loading="lazy" draggable={false}
          alt={view.name + ' in the first GNM fit'}
          style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}
          className="absolute inset-0 h-full w-full"
        />
        <div aria-hidden className="absolute inset-x-3 top-3 flex justify-between text-xs font-medium text-white">
          <span className={'rounded-sm bg-black/60 px-2 py-1 ' + (split < 32 ? 'invisible' : '')}>First fit</span>
          <span className={'rounded-sm bg-black/60 px-2 py-1 ' + (split > 66 ? 'invisible' : '')}>Astra 6.3</span>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#fff] shadow" style={{ left: split + '%' }}>
          <span className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fff] text-gray-950 shadow">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 7 4 11l4 4m6-8 4 4-4 4" />
            </svg>
          </span>
        </div>
        <input
          type="range" min={0} max={100} step={1} value={split}
          onChange={event => setSplit(Number(event.currentTarget.value))}
          aria-label={'Compare ' + view.name.toLowerCase() + ' renders'}
          aria-valuetext={split + '% first fit, ' + (100 - split) + '% Astra 6.3'}
          className="peer absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-inset peer-focus-visible:ring-blue-500" />
      </div>
      <figcaption className="mt-2 text-sm text-gray-500 dark:text-gray-400" aria-live="polite">
        {view.note}
      </figcaption>
    </figure>
  )
}
