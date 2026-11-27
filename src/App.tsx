import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { analyzeGame, type Classification, type MoveAnalysis } from './analysis'
import { ClassificationPanel } from './ClassificationPanel'
import { loadStockfish } from './stockfish'

const SAMPLE_PGN = `[Event "Sample"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 1-0`

function parseHeaders(pgn: string): { white: string; black: string } {
  const whiteMatch = pgn.match(/\[White\s+"([^"]*)"\]/i)
  const blackMatch = pgn.match(/\[Black\s+"([^"]*)"\]/i)
  const white = (whiteMatch?.[1] || '').trim() || 'Unknown'
  const black = (blackMatch?.[1] || '').trim() || 'Unknown'
  return { white, black }
}

export default function App() {
  const [pgnInput, setPgnInput] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [game, setGame] = useState<Chess | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [currentPly, setCurrentPly] = useState(0)
  const [analyses, setAnalyses] = useState<MoveAnalysis[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [whiteName, setWhiteName] = useState('Unknown')
  const [blackName, setBlackName] = useState('Unknown')
  const engineReady = useRef(false)

  // Arrow keys: Left = previous move, Right = next move
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack when typing in textarea/input
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setCurrentPly((p) => Math.max(0, p - 1))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setCurrentPly((p) => Math.min(history.length, p + 1))
      } else if (e.key === 'ArrowUp' || e.key === 'Home') {
        e.preventDefault()
        setCurrentPly(0)
      } else if (e.key === 'ArrowDown' || e.key === 'End') {
        e.preventDefault()
        setCurrentPly(history.length)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [history.length])

  const fen = useMemo(() => {
    if (!game) return 'start'
    const g = new Chess()
    const moves = history.slice(0, currentPly)
    for (const m of moves) g.move(m)
    return g.fen()
  }, [game, history, currentPly])

  const currentAnalysis = currentPly > 0 ? analyses[currentPly - 1] : undefined

  const customArrows = useMemo(() => {
    if (!currentAnalysis) return []
    const showArrow =
      currentAnalysis.classification === 'Blunder' ||
      currentAnalysis.classification === 'Mistake' ||
      currentAnalysis.classification === 'Miss'
    if (!showArrow || !currentAnalysis.bestUci) return []

    const uci = currentAnalysis.bestUci
    if (uci.length < 4) return []
    const from = uci.slice(0, 2)
    const to = uci.slice(2, 4)
    return [[from, to, '#e74c3c']] as [string, string, string][]
  }, [currentAnalysis])

  const loadPgn = useCallback((raw: string) => {
    setError(null)
    setStatus(null)
    setAnalyses([])
    try {
      const headers = parseHeaders(raw)
      setWhiteName(headers.white)
      setBlackName(headers.black)

      const chess = new Chess()
      chess.loadPgn(raw.trim())
      const moves = chess.history()
      setGame(chess)
      setHistory(moves)
      setCurrentPly(moves.length)
      setStatus(`Loaded ${moves.length} moves · ${headers.white} vs ${headers.black}`)
    } catch (e: any) {
      setError(e?.message || 'Invalid PGN')
      setGame(null)
      setHistory([])
      setWhiteName('Unknown')
      setBlackName('Unknown')
    }
  }, [])

  const onFile = (file: File | null) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => loadPgn(String(reader.result || ''))
    reader.readAsText(file)
  }

  const runAnalysis = async () => {
    if (!game || history.length === 0) {
      setError('Load a game first')
      return
    }
    setAnalyzing(true)
    setProgress(0)
    setError(null)
    setStatus('Starting Stockfish…')

    try {
      if (!engineReady.current) {
        await loadStockfish()
        engineReady.current = true
      }
      const results = await analyzeGame(history, (done, total) => {
        setProgress(Math.round((done / total) * 100))
        setStatus(`Analyzing… ${done}/${total}`)
      })
      setAnalyses(results)
      setStatus('Analysis complete')
    } catch (e: any) {
      console.error(e)
      setError(
        e?.message ||
          'Stockfish failed to load. Put Stockfish 19 files in public/stockfish/ (see README).'
      )
    } finally {
      setAnalyzing(false)
    }
  }

  const counts = useMemo(() => {
    const empty: Record<Classification, number> = {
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
    for (const a of analyses) {
      empty[a.classification]++
    }
    return empty
  }, [analyses])

  const topName = orientation === 'white' ? blackName : whiteName
  const bottomName = orientation === 'white' ? whiteName : blackName
  const topIsWhite = orientation === 'black'
  const bottomIsWhite = orientation === 'white'

  return (
    <div className='app'>
      <header className='app-header'>
        <div>
          <h1>Chess Match Analyzer</h1>
          <p>Paste a PGN or upload a file. Full Stockfish analysis runs in your browser.</p>
        </div>
        <div className='badge-engine'>
          <span />
          Stockfish 19
        </div>
      </header>

      <section className='card load-section'>
        <div className='card-title'>Load game</div>
        <textarea
          value={pgnInput}
          onChange={(e) => setPgnInput(e.target.value)}
          placeholder='Paste full PGN here… Include [White] and [Black] headers if available'
        />
        <div className='load-actions'>
          <button type='button' className='btn btn-primary' onClick={() => loadPgn(pgnInput)}>
            Load PGN
          </button>
          <button type='button' className='btn btn-secondary' onClick={() => loadPgn(SAMPLE_PGN)}>
            Sample game
          </button>
          <label className='btn btn-secondary btn-file'>
            Upload .pgn
            <input
              type='file'
              accept='.pgn,text/plain'
              onChange={(e) => onFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>
      </section>

      {error && <div className='alert alert-error'>{error}</div>}

      {status && (
        <div className='alert alert-status'>
          <span>{status}</span>
          {analyzing && (
            <div className='progress-bar'>
              <div style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      )}

      {!game && !error && (
        <div className='card empty-hint'>
          Load a PGN to open the board and run analysis.
        </div>
      )}

      {game && (
        <div className='analysis-grid'>
          <div className='board-column'>
            <div className='player-bar top'>
              <div className={`player-dot ${topIsWhite ? 'white' : 'black'}`} />
              <span className='player-name'>{topName}</span>
              <span className='player-side'>{topIsWhite ? 'White' : 'Black'}</span>
            </div>

            <div className='board-wrap'>
              <Chessboard
                position={fen}
                boardOrientation={orientation}
                arePiecesDraggable={false}
                customArrows={customArrows}
                customBoardStyle={{
                  borderRadius: 0,
                  boxShadow: 'none',
                }}
              />

              {currentAnalysis && (
                <div
                  className='class-badge'
                  style={{ background: colorFor(currentAnalysis.classification) }}
                >
                  {currentAnalysis.classification}
                  {shortLabel(currentAnalysis.classification) && (
                    <span>{shortLabel(currentAnalysis.classification)}</span>
                  )}
                </div>
              )}

              {currentAnalysis &&
                (currentAnalysis.classification === 'Blunder' ||
                  currentAnalysis.classification === 'Mistake' ||
                  currentAnalysis.classification === 'Miss') &&
                currentAnalysis.bestSan && (
                  <div className='best-hint'>
                    Best was <strong>{currentAnalysis.bestSan}</strong>
                    {customArrows.length > 0 && ' · red arrow'}
                  </div>
                )}
            </div>

            <div className='player-bar bottom'>
              <div className={`player-dot ${bottomIsWhite ? 'white' : 'black'}`} />
              <span className='player-name'>{bottomName}</span>
              <span className='player-side'>{bottomIsWhite ? 'White' : 'Black'}</span>
            </div>

            <div className='board-controls'>
              <button
                type='button'
                className='btn btn-ghost'
                onClick={() => setCurrentPly(0)}
                disabled={currentPly === 0}
                title='Start'
              >
                ⏮
              </button>
              <button
                type='button'
                className='btn btn-ghost'
                onClick={() => setCurrentPly((p) => Math.max(0, p - 1))}
                disabled={currentPly === 0}
                title='Previous'
              >
                ←
              </button>
              <button
                type='button'
                className='btn btn-ghost'
                onClick={() => setCurrentPly((p) => Math.min(history.length, p + 1))}
                disabled={currentPly >= history.length}
                title='Next'
              >
                →
              </button>
              <button
                type='button'
                className='btn btn-ghost'
                onClick={() => setCurrentPly(history.length)}
                disabled={currentPly >= history.length}
                title='End'
              >
                ⏭
              </button>
              <button
                type='button'
                className='btn btn-ghost'
                onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                title='Flip board'
              >
                ↺ Flip
              </button>
              <button
                type='button'
                className='btn btn-analyze'
                onClick={runAnalysis}
                disabled={analyzing}
              >
                {analyzing ? `${progress}%` : 'Analyze'}
              </button>
            </div>
          </div>

          <div className='side-panel'>
            <ClassificationPanel counts={counts} />

            <div className='card'>
              <div className='card-title'>Moves</div>
              <div className='moves-list'>
                {history.map((san, i) => {
                  const a = analyses[i]
                  const active = i === currentPly - 1
                  return (
                    <button
                      key={i}
                      type='button'
                      className={`move-btn${active ? ' active' : ''}`}
                      onClick={() => setCurrentPly(i + 1)}
                      style={
                        a && !active
                          ? { borderColor: colorFor(a.classification) + '66' }
                          : undefined
                      }
                    >
                      <span className='move-num'>
                        {Math.floor(i / 2) + 1}
                        {i % 2 === 0 ? '.' : '...'}
                      </span>
                      <span className='move-san'>{san}</span>
                      {a && (
                        <span
                          className='move-class'
                          style={{ color: active ? '#fff' : colorFor(a.classification) }}
                        >
                          {shortLabel(a.classification)}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {currentAnalysis && (
              <div className='card'>
                <div className='card-title'>Current move</div>
                <div className='current-detail'>
                  <div
                    className='current-class'
                    style={{ color: colorFor(currentAnalysis.classification) }}
                  >
                    {currentAnalysis.classification}
                    {shortLabel(currentAnalysis.classification) && (
                      <span style={{ marginLeft: 8, opacity: 0.85 }}>
                        {shortLabel(currentAnalysis.classification)}
                      </span>
                    )}
                  </div>
                  <div className='current-meta'>
                    Loss of {currentAnalysis.lossPct.toFixed(1)}% win chance
                    {currentAnalysis.bestSan && (
                      <>
                        {' · '}
                        best was <strong>{currentAnalysis.bestSan}</strong>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function colorFor(c: Classification): string {
  const map: Record<Classification, string> = {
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
  return map[c] || '#aaa'
}

function shortLabel(c: Classification): string {
  const map: Partial<Record<Classification, string>> = {
    Brilliant: '!!',
    Great: '!',
    Best: '★',
    Excellent: '✓',
    Good: '✓',
    Inaccuracy: '?!',
    Mistake: '?',
    Miss: '✕',
    Blunder: '??',
    Book: '📖',
  }
  return map[c] || ''
}
