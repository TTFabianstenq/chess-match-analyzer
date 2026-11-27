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

export function ClassificationPanel({ counts }: { counts: Record<Classification, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className='card'>
      <div className='card-title'>Move quality{total > 0 ? ` · ${total} moves` : ''}</div>
      <div className='class-grid'>
        {ORDER.map((label) => (
          <div key={label} className='class-row'>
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
            <div className='class-count'>{counts[label]}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
