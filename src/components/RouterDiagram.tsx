import { useEffect, useRef, useState } from 'react'
import rough from 'roughjs'

// Hand-drawn "separate keys vs one router" diagram for the router post.
// Drawn live with rough.js. Hover (or tap) a provider to trace its path; the sketch wobbles while you do.
// Side by side on wide screens, stacked on narrow ones.

const PROVIDERS = [
  { name: 'Claude', kind: 'text' },
  { name: 'Google', kind: 'image + video' },
  { name: 'ElevenLabs', kind: 'audio' },
  { name: '…', kind: 'and the rest' },
]
const YS = [110, 220, 330, 440]
const PANEL = 600

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const m = (x1 + x2) / 2
  return `M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`
}

function useDark() {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const el = document.documentElement
    const obs = new MutationObserver(() => setDark(el.classList.contains('dark')))
    obs.observe(el, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])
  return dark
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

export function RouterDiagram() {
  const ink = useRef<SVGGElement>(null)
  const dark = useDark()
  const narrow = useNarrow()
  const [hover, setHover] = useState<number | null>(null)
  const [seed, setSeed] = useState(1)

  // Wobble the sketch while something is hovered.
  useEffect(() => {
    if (hover === null) return
    const t = setInterval(() => setSeed((s) => (s % 1000) + 1), 160)
    return () => clearInterval(t)
  }, [hover])

  const c = dark
    ? { ink: '#e7e5e4', soft: '#a8a29e', faint: '#57534e', paper: '#1c1917', key: '#fb923c', hi: '#ca8a04', box: '#0c0a09' }
    : { ink: '#2b2a28', soft: '#8a8274', faint: '#d6d0c4', paper: '#fbf7ee', key: '#c2410c', hi: '#fde047', box: '#ffffff' }

  const right = narrow ? { x: 0, y: PANEL } : { x: PANEL, y: 0 }
  const W = narrow ? PANEL : PANEL * 2
  const H = narrow ? PANEL * 2 : PANEL

  useEffect(() => {
    const g = ink.current
    if (!g) return
    const svg = g.ownerSVGElement!
    const rc = rough.svg(svg)
    g.replaceChildren()
    const base = { seed, roughness: 1.3 }
    const add = (n: SVGGElement, dx = 0, dy = 0) => {
      if (dx || dy) n.setAttribute('transform', `translate(${dx} ${dy})`)
      g.appendChild(n)
    }
    const lineColor = (i: number) => (hover === null ? c.soft : hover === i ? c.key : c.faint)
    const lineWidth = (i: number) => (hover === i ? 2.6 : 1.6)
    const box = (x: number, y: number, w: number, h: number, dx: number, dy: number, o: object = {}) =>
      add(rc.rectangle(x, y, w, h, { ...base, stroke: c.ink, strokeWidth: 1.8, fill: c.box, fillStyle: 'solid', ...o }), dx, dy)
    const key = (x: number, y: number, col: string, dx: number, dy: number) => {
      add(rc.circle(x - 7, y, 13, { ...base, stroke: col, strokeWidth: 2 }), dx, dy)
      add(rc.line(x, y, x + 13, y, { ...base, stroke: col, strokeWidth: 2 }), dx, dy)
      add(rc.line(x + 9, y, x + 9, y + 6, { ...base, stroke: col, strokeWidth: 2 }), dx, dy)
      add(rc.line(x + 13, y, x + 13, y + 5, { ...base, stroke: col, strokeWidth: 2 }), dx, dy)
    }

    // divider
    if (narrow) add(rc.line(60, PANEL, PANEL - 60, PANEL, { ...base, stroke: c.faint, strokeWidth: 1.5, roughness: 2 }))
    else add(rc.line(PANEL, 80, PANEL, 540, { ...base, stroke: c.faint, strokeWidth: 1.5, roughness: 2 }))

    // left: one key per provider
    box(50, 248, 165, 70, 0, 0)
    PROVIDERS.forEach((_, i) => {
      const y = YS[i]
      add(rc.path(curve(215, 283, 390, y + 32), { ...base, stroke: lineColor(i), strokeWidth: lineWidth(i) }))
      box(390, y, 170, 64, 0, 0, hover === i ? { strokeWidth: 2.6 } : {})
      key(362, y + 16, hover === null || hover === i ? c.key : c.faint, 0, 0)
    })

    // right: one key to the router
    const { x: dx, y: dy } = right
    box(30, 248, 160, 70, dx, dy)
    add(rc.line(190, 283, 250, 283, { ...base, stroke: hover === null ? c.ink : c.key, strokeWidth: hover === null ? 2.4 : 2.8 }), dx, dy)
    key(218, 266, c.key, dx, dy)
    add(rc.rectangle(250, 248, 115, 70, { ...base, fill: c.hi, fillStyle: 'hachure', hachureGap: 5, fillWeight: 2.5, stroke: c.ink, strokeWidth: 2.2, roughness: 1.6 }), dx, dy)
    PROVIDERS.forEach((_, i) => {
      const y = YS[i]
      add(rc.path(curve(365, 283, 410, y + 32), { ...base, stroke: lineColor(i), strokeWidth: lineWidth(i) }), dx, dy)
      box(410, y + 8, 150, 48, dx, dy, { stroke: hover === i ? c.ink : c.soft, strokeWidth: hover === i ? 2.4 : 1.4 })
    })
    add(rc.line(170, 550, 430, 552, { ...base, stroke: c.hi, strokeWidth: 14, roughness: 2.2, bowing: 3 }), dx, dy)
  }, [seed, hover, dark, narrow])

  const T = ({ x, y, size, children, color = c.ink, weight = 700 }: { x: number; y: number; size: number; children: string; color?: string; weight?: number }) => (
    <text x={x} y={y} fontSize={size} fill={color} fontWeight={weight} textAnchor="middle" style={{ pointerEvents: 'none' }}>
      {children}
    </text>
  )

  const hovered = hover === null ? null : PROVIDERS[hover]
  const leftNote = hovered ? `${hovered.name}: another account, another key` : 'four accounts, four bills, four keys'
  const rightNote = hovered ? `${hovered.name}: same key as everything else` : 'one account, one bill, one key'
  const hit = (i: number) => ({
    onMouseEnter: () => setHover(i),
    onMouseLeave: () => setHover(null),
    onClick: () => setHover((h) => (h === i ? null : i)),
    style: { cursor: 'pointer' },
    fill: 'transparent',
  })

  return (
    <figure className="not-prose my-8">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto select-none rounded-sm"
        style={{ fontFamily: 'Caveat, "Comic Sans MS", cursive', background: c.paper }}
        role="img"
        aria-label="Without a router, a side project holds separate keys for Claude, Google, ElevenLabs and the rest. With one, a single key goes to the router, which reaches them all."
      >
        <g ref={ink} />
        {/* left panel text */}
        <T x={300} y={62} size={34} color={c.soft}>the usual way</T>
        <T x={132} y={292} size={28}>side project</T>
        {PROVIDERS.map((p, i) => (
          <g key={p.name}>
            <T x={475} y={YS[i] + 34} size={28}>{p.name}</T>
            <T x={475} y={YS[i] + 56} size={20} color={c.soft} weight={500}>{p.kind}</T>
            <rect x={390} y={YS[i]} width={170} height={64} {...hit(i)} />
          </g>
        ))}
        <T x={300} y={548} size={26} color={c.soft} weight={500}>{leftNote}</T>

        {/* right panel text */}
        <g transform={`translate(${right.x} ${right.y})`}>
          <T x={300} y={62} size={34} color={c.soft}>with a router</T>
          <T x={110} y={292} size={28}>side project</T>
          <T x={307} y={293} size={30} color={dark ? '#fafaf9' : c.ink}>router</T>
          {PROVIDERS.map((p, i) => (
            <g key={p.name}>
              <T x={485} y={YS[i] + 41} size={24}>{p.name}</T>
              <rect x={410} y={YS[i] + 8} width={150} height={48} {...hit(i)} />
            </g>
          ))}
          <T x={300} y={548} size={28}>{rightNote}</T>
        </g>
      </svg>
      <figcaption className="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Hover (or tap) a provider.</figcaption>
    </figure>
  )
}
