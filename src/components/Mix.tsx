import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { mixes, shuffleDemo, type ShuffleRun } from '../data/mixes'

// The clips for the song mixing post (blog/counting-to-four): see data/mixes.ts for where they come from.
const BASE = '/blog/counting-to-four'
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// only one clip plays at a time
let current: HTMLAudioElement | null = null

/** One mix to listen to: the end of a song, the overlap (shaded) and the start of the next, with a playhead. */
export function Mix({ id, title, caption }: { id: string; title: ReactNode; caption?: ReactNode }) {
  const clip = mixes[id]
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)

  // timeupdate only fires a few times a second, so follow the clock ourselves while it plays
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      setTime(audio.current?.currentTime ?? 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  if (!clip) return null
  const { duration, mix, peaks } = clip
  const pct = (t: number) => `${(Math.min(Math.max(t, 0), duration) / duration) * 100}%`
  const n = peaks.length
  const at = (t: number) => (t / duration) * n

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (el.paused) {
      if (current && current !== el) current.pause()
      current = el
      void el.play()
    } else el.pause()
  }
  const seek = (t: number) => {
    const el = audio.current
    if (!el) return
    el.currentTime = Math.min(Math.max(t, 0), duration - 0.05)
    setTime(el.currentTime)
  }
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    seek(((e.clientX - box.left) / box.width) * duration)
    if (audio.current?.paused) toggle()
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') seek(time - 2)
    else if (e.key === 'ArrowRight') seek(time + 2)
    else if (e.key === ' ' || e.key === 'Enter') toggle()
    else return
    e.preventDefault()
  }

  const bars = (
    <>
      {peaks.map((p, i) => {
        const h = Math.max(2, p * 92)
        return <rect key={i} x={i + 0.15} y={50 - h / 2} width={0.7} height={h} />
      })}
    </>
  )

  return (
    <figure className="not-prose my-8">
      <div className="rounded-sm border border-gray-200 p-3 dark:border-gray-800 sm:p-4">
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? 'Pause' : 'Play'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-900 text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 dark:bg-white dark:text-gray-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-gray-950"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden>
              {playing ? <path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" /> : <path d="M4 2l10 6-10 6z" />}
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{title}</div>
            <div className="truncate font-mono text-[11px] text-gray-500">
              {clip.a} {clip.bpmA} → {clip.b} {clip.bpmB} BPM
            </div>
          </div>
          <div className="shrink-0 font-mono text-[11px] tabular-nums text-gray-500">
            {clock(time)} / {clock(duration)}
          </div>
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label="Position in the clip"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={clock(time)}
          onClick={onClick}
          onKeyDown={onKey}
          className="relative h-20 cursor-pointer text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 dark:text-gray-100"
        >
          <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            {/* where the two songs overlap */}
            <rect x={at(mix[0])} y={0} width={at(mix[1]) - at(mix[0])} height={100} className="fill-amber-400/20 dark:fill-amber-300/15" />
            {/* each pass of a loop */}
            {clip.loops.slice(0, -1).map((t, i) => (
              <rect key={t} x={at(t)} y={0} width={at(clip.loops[i + 1]) - at(t)} height={5} className={i % 2 ? 'fill-amber-500/50' : 'fill-amber-500'} />
            ))}
            {/* the beats both songs share */}
            {clip.beats.map((t, i) => (
              <rect key={t} x={at(t) - 0.15} y={i % 4 === 0 ? 88 : 94} width={0.3} height={i % 4 === 0 ? 12 : 6} className="fill-amber-600 dark:fill-amber-400" />
            ))}
            {clip.lands !== undefined && <rect x={at(clip.lands) - 0.2} y={0} width={0.4} height={100} className="fill-amber-600 dark:fill-amber-400" />}
            <g fill="currentColor" opacity={0.28}>{bars}</g>
            {/* the part already heard, drawn again at full strength */}
            <svg x={0} y={0} width={at(time)} height={100} viewBox={`0 0 ${at(time) || 0.001} 100`} preserveAspectRatio="none" overflow="hidden">
              <g fill="currentColor">{bars}</g>
            </svg>
          </svg>
          <div className="pointer-events-none absolute inset-y-0 w-px bg-gray-900 dark:bg-white" style={{ left: pct(time) }} />
        </div>

        <div className="mt-1.5 flex font-mono text-[11px] text-gray-500">
          <span className="truncate" style={{ width: pct(mix[0]) }}>{clip.a}</span>
          <span className="truncate text-center text-amber-700 dark:text-amber-400" style={{ width: pct(mix[1] - mix[0]) }}>
            {clip.summary.toLowerCase()}
          </span>
          <span className="min-w-0 flex-1 truncate text-right">{clip.b}</span>
        </div>

        <audio
          ref={audio}
          src={`${BASE}/${id}.mp3`}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false)
            setTime(0)
          }}
        />
      </div>
      {caption && <figcaption className="mt-2 text-sm text-gray-500">{caption}</figcaption>}
    </figure>
  )
}

function Run({ run, label }: { run: ShuffleRun; label: string }) {
  const w = 480
  const h = 96
  const x = (i: number) => 26 + (i / (run.order.length - 1)) * (w - 34) // room on the left for the tempo labels
  // tempo on a log scale, so "8% faster" is the same step anywhere
  const y = (bpm: number) => h - 10 - ((Math.log(bpm) - Math.log(64)) / (Math.log(170) - Math.log(64))) * (h - 20)
  const hits = run.near.filter(Boolean).length
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{label}</span>
        <span className="font-mono text-[11px] text-gray-500">
          {hits} of {run.near.length} changes in reach here · {run.share}% on average
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full text-gray-900 dark:text-gray-100" role="img" aria-label={`${label}: ${hits} of ${run.near.length} changes within beatmatching reach`}>
        {[80, 100, 125, 160].map((bpm) => (
          <g key={bpm}>
            <line x1={0} x2={w} y1={y(bpm)} y2={y(bpm)} stroke="currentColor" strokeOpacity={0.08} />
            <text x={0} y={y(bpm) - 2} fontSize={7} fill="currentColor" fillOpacity={0.4} fontFamily="ui-monospace, monospace">{bpm}</text>
          </g>
        ))}
        {run.near.map((near, i) => (
          <line
            key={i}
            x1={x(i)}
            y1={y(run.order[i].bpm)}
            x2={x(i + 1)}
            y2={y(run.order[i + 1].bpm)}
            stroke="currentColor"
            strokeWidth={near ? 1.6 : 0.8}
            strokeOpacity={near ? 1 : 0.3}
            strokeDasharray={near ? undefined : '2 2'}
          />
        ))}
        {run.order.map((song, i) => (
          <circle key={song.title} cx={x(i)} cy={y(song.bpm)} r={2.4} fill="currentColor">
            <title>{`${song.title}, ${song.bpm} BPM`}</title>
          </circle>
        ))}
      </svg>
    </div>
  )
}

/** The same 25 songs shuffled both ways: each dot is a song at its tempo, a solid line a change that could be beatmatched. */
export function ShuffleDemo({ caption }: { caption?: ReactNode }) {
  return (
    <figure className="not-prose my-8">
      <div className="grid gap-5 rounded-sm border border-gray-200 p-3 dark:border-gray-800 sm:p-4">
        <Run run={shuffleDemo.plain} label="Plain shuffle" />
        <Run run={shuffleDemo.picked} label="Picking the next song" />
      </div>
      {caption && <figcaption className="mt-2 text-sm text-gray-500">{caption}</figcaption>}
    </figure>
  )
}
