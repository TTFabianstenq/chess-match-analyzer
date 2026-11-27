/** Vertical eval bar. evalCp is white-perspective centipawns. */
export function EvalBar({ evalCp, height = 360 }: { evalCp: number; height?: number }) {
  const clamped = Math.max(-1000, Math.min(1000, evalCp))
  const whitePct = 50 + (clamped / 1000) * 50

  const label =
    Math.abs(clamped) >= 900
      ? (clamped > 0 ? 'M' : '-M')
      : (clamped / 100).toFixed(1)

  return (
    <div className='eval-bar' style={{ height }}>
      <div className='eval-bar-black' style={{ height: `${100 - whitePct}%` }} />
      <div className='eval-bar-white' style={{ height: `${whitePct}%` }} />
      <div className='eval-bar-label'>{label}</div>
    </div>
  )
}
