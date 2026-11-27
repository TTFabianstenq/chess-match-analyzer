import type { MoveAnalysis } from './analysis'

/** Simple SVG eval graph (White positive = up). */
export function EvalGraph({
  analyses,
  currentPly,
  onSelectPly,
}: {
  analyses: MoveAnalysis[]
  currentPly: number
  onSelectPly: (ply: number) => void
}) {
  if (analyses.length === 0) {
    return (
      <div className='eval-graph empty'>
        Analyse the game to see the evaluation graph.
      </div>
    )
  }

  const w = 320
  const h = 100
  const pad = 4
  const vals = analyses.map((a) => {
    const cp = Math.max(-800, Math.min(800, a.evalAfter))
    return cp
  })
  const maxAbs = 800

  const points = vals.map((v, i) => {
    const x = pad + (i / Math.max(1, vals.length - 1)) * (w - pad * 2)
    const y = h / 2 - (v / maxAbs) * (h / 2 - pad)
    return `${x},${y}`
  })

  const midY = h / 2
  const areaPath =
    `M ${pad},${midY} ` +
    points.map((p) => `L ${p}`).join(' ') +
    ` L ${pad + (w - pad * 2)},${midY} Z`

  const cursorX =
    currentPly > 0
      ? pad + ((currentPly - 1) / Math.max(1, vals.length - 1)) * (w - pad * 2)
      : pad

  return (
    <div className='eval-graph'>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width='100%'
        height={h}
        preserveAspectRatio='none'
        onClick={(e) => {
          const rect = (e.target as SVGElement).closest('svg')!.getBoundingClientRect()
          const ratio = (e.clientX - rect.left) / rect.width
          const idx = Math.round(ratio * (vals.length - 1))
          onSelectPly(Math.max(0, Math.min(vals.length, idx + 1)))
        }}
        style={{ cursor: 'pointer', display: 'block' }}
      >
        <rect x={0} y={0} width={w} height={h} fill='#0d1117' rx={4} />
        <line x1={pad} y1={midY} x2={w - pad} y2={midY} stroke='#333' strokeWidth={1} />
        <path d={areaPath} fill='rgba(59,130,246,0.2)' />
        <polyline
          points={points.join(' ')}
          fill='none'
          stroke='#3b82f6'
          strokeWidth={2}
          strokeLinejoin='round'
        />
        {currentPly > 0 && (
          <line
            x1={cursorX}
            y1={pad}
            x2={cursorX}
            y2={h - pad}
            stroke='#f7c631'
            strokeWidth={1.5}
          />
        )}
      </svg>
    </div>
  )
}
