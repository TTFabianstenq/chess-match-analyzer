import type { Classification } from './analysis'

const ORDER: Classification[] = [
  'Brilliant',
  'Great',
  'Book',
  'Best',
  'Excellent',
  'Good',
  'Inaccuracy',
  'Mistake',
  'Miss',
  'Blunder',
]

const ICONS: Record<Classification, string> = {
  Brilliant: '!!',
  Great: '!',
  Book: '📖',
  Best: '★',
  Excellent: '✓',
  Good: '✓',
  Inaccuracy: '?!',
  Mistake: '?',
  Miss: '✕',
  Blunder: '??',
}

const COLORS: Record<Classification, string> = {
  Brilliant: '#00c7b0',
  Great: '#5b9bd5',
  Book: '#d4a574',
  Best: '#81b64c',
  Excellent: '#81b64c',
  Good: '#95b46a',
  Inaccuracy: '#f7c631',
  Mistake: '#e69f00',
  Miss: '#e67e22',
  Blunder: '#e74c3c',
}

export type ClassCounts = Record<Classification, number>

export function emptyCounts(): ClassCounts {
  return {
    Brilliant: 0,
    Great: 0,
    Book: 0,
    Best: 0,
    Excellent: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Miss: 0,
    Blunder: 0,
  }
}

/** Rough accuracy from classification mix (similar idea to common game reviews). */
function accuracyFromCounts(c: ClassCounts): number | null {
  const total = Object.values(c).reduce((a, b) => a + b, 0)
  if (total === 0) return null
  const weights: Record<Classification, number> = {
    Brilliant: 100,
    Great: 100,
    Book: 100,
    Best: 100,
    Excellent: 95,
    Good: 85,
    Inaccuracy: 60,
    Mistake: 30,
    Miss: 20,
    Blunder: 0,
  }
  let sum = 0
  for (const k of ORDER) sum += c[k] * weights[k]
  return Math.round(sum / total)
}

interface Props {
  white: ClassCounts
  black: ClassCounts
  whiteName: string
  blackName: string
}

export function ClassificationPanel({ white, black, whiteName, blackName }: Props) {
  const total =
    Object.values(white).reduce((a, b) => a + b, 0) +
    Object.values(black).reduce((a, b) => a + b, 0)

  const whiteAcc = accuracyFromCounts(white)
  const blackAcc = accuracyFromCounts(black)

  const wLabel = whiteName === 'Unknown' ? 'White' : whiteName
  const bLabel = blackName === 'Unknown' ? 'Black' : blackName

  return (
    <div className='card'>
      <div className='card-title'>
        Move quality{total > 0 ? ` · ${total} moves` : ''}
      </div>

      {total > 0 && (
        <div className='accuracy-row'>
          <div className='accuracy-card'>
            <div className='acc-label' title={wLabel}>{wLabel}</div>
            <div className='acc-value' style={{ color: whiteAcc != null && whiteAcc >= 80 ? '#81b64c' : whiteAcc != null && whiteAcc < 50 ? '#e74c3c' : '#e8eaef' }}>
              {whiteAcc != null ? `${whiteAcc}%` : '—'}
            </div>
          </div>
          <div className='accuracy-card'>
            <div className='acc-label' title={bLabel}>{bLabel}</div>
            <div className='acc-value' style={{ color: blackAcc != null && blackAcc >= 80 ? '#81b64c' : blackAcc != null && blackAcc < 50 ? '#e74c3c' : '#e8eaef' }}>
              {blackAcc != null ? `${blackAcc}%` : '—'}
            </div>
          </div>
        </div>
      )}

      <div className='class-grid-by-side'>
        <div className='class-header-row'>
          <div />
          <div className='class-header-side' title={wLabel}>
            {wLabel}
          </div>
          <div className='class-header-side' title={bLabel}>
            {bLabel}
          </div>
        </div>

        {ORDER.map((label) => (
          <div key={label} className='class-data-row'>
            <div className='class-label' style={{ color: COLORS[label] }}>
              <div
                className='class-icon'
                style={{
                  background: COLORS[label] + '28',
                  color: COLORS[label],
                }}
              >
                {ICONS[label]}
              </div>
              {label}
            </div>
            <div className='class-count'>{white[label]}</div>
            <div className='class-count'>{black[label]}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
