import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { analyzeGame, type Classification, type MoveAnalysis } from './analysis'
import { ClassificationPanel } from './ClassificationPanel'
import { EvalBar } from './EvalBar'
import { EvalGraph } from './EvalGraph'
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
  const [showLoad, setShowLoad] = useState(true)
  const engineReady = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
    for (const m of history.slice(0, currentPly)) g.move(m)
    return g.fen()
  }, [game, history, currentPly])

  const currentAnalysis = currentPly > 0 ? analyses[currentPly - 1] : undefined

  const evalCp = useMemo(() => {
    if (currentAnalysis) return currentAnalysis.evalAfter
    if (analyses.length > 0 && currentPly === 0) return analyses[0].evalBefore
    return 0
  }, [currentAnalysis, analyses, currentPly])

  const customArrows = useMemo(() => {
    if (!currentAnalysis) return []
    const bad =
      currentAnalysis.classification === 'Blunder' ||
      currentAnalysis.classification === 'Mistake' ||
      currentAnalysis.classification === 'Miss'
    if (!bad || !currentAnalysis.bestUci || currentAnalysis.bestUci.length < 4) return []
    const u = currentAnalysis.bestUci
    return [[u.slice(0, 2), u.slice(2, 4), '#e74c3c']] as [string, string, string][]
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
      setStatus(`Loaded ${moves.length} moves`)
      setShowLoad(false)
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
      setError(e?.message || 'Stockfish failed to load. See README for engine files.')
    } finally {
      setAnalyzing(false)
    }
  }

  const { whiteCounts, blackCounts } = useMemo(() => {
    const empty = (): Record<Classification, number> => ({
      Brilliant: 0, Great: 0, Book: 0, Best: 0, Excellent: 0,
      Good: 0, Inaccuracy: 0, Mistake: 0, Miss: 0, Blunder: 0,
    })
    const white = empty()
    const black = empty()
    for (const a of analyses) {
      if (a.ply % 2 === 0) white[a.classification]++
      else black[a.classification]++
    }
    return { whiteCounts: white, blackCounts: black }
  }, [analyses])

  const topName = orientation === 'white' ? blackName : whiteName
  const bottomName = orientation === 'white' ? whiteName : blackName
  const topIsWhite = orientation === 'black'
  const bottomIsWhite = orientation === 'white'

  const pairs = useMemo(() => {
    const out: { num: number; w?: string; b?: string; wi: number; bi?: number }[] = []
    for (let i = 0; i < history.length; i += 2) {
      out.push({
        num: Math.floor(i / 2) + 1,
        w: history[i],
        b: history[i + 1],
        wi: i,
        bi: history[i + 1] !== undefined ? i + 1 : undefined,
      })
    }
    return out
  }, [history])

  return (
    <div className='shell'>
      <header className='topbar'>
        <div className='topbar-brand'>
          <span className='logo'>♟</span>
          <span>Match Analyzer</span>
        </div>
        <div className='topbar-actions'>
          <button type='button' className='btn btn-ghost' onClick={() => setShowLoad((s) => !s)}>
            {showLoad ? 'Hide load' : 'Load game'}
          </button>
          <span className='badge-engine'><span /> Stockfish 19</span>
        </div>
      </header>

      {showLoad && (
        <section className='load-bar'>
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            placeholder='Paste PGN (with [White]/[Black] headers)…'
            rows={3}
          />
          <div className='load-actions'>
            <button type='button' className='btn btn-primary' onClick={() => loadPgn(pgnInput)}>Load PGN</button>
            <button type='button' className='btn btn-secondary' onClick={() => loadPgn(SAMPLE_PGN)}>Sample</button>
            <label className='btn btn-secondary btn-file'>
              Upload .pgn
              <input type='file' accept='.pgn,text/plain' onChange={(e) => onFile(e.target.files?.[0] || null)} />
            </label>
          </div>
        </section>
      )}

      {error && <div className='alert alert-error'>{error}</div>}
      {status && (
        <div className='alert alert-status'>
          <span>{status}</span>
          {analyzing && (
            <div className='progress-bar'><div style={{ width: `${progress}%` }} /></div>
          )}
        </div>
      )}

      {!game ? (
        <div className='empty-state'>Paste a PGN or load the sample game to start.</div>
      ) : (
        <div className='main-layout'>
          <div className='board-area'>
            <div className='player-bar top'>
              <div className={`player-dot ${topIsWhite ? 'white' : 'black'}`} />
              <span className='player-name'>{topName}</span>
              <span className='player-side'>{topIsWhite ? 'White' : 'Black'}</span>
            </div>

            <div className='board-row'>
              <EvalBar evalCp={orientation === 'white' ? evalCp : -evalCp} height={420} />
              <div className='board-wrap'>
                <Chessboard
                  position={fen}
                  boardOrientation={orientation}
                  arePiecesDraggable={false}
                  customArrows={customArrows}
                  customBoardStyle={{ borderRadius: 0, boxShadow: 'none' }}
                  boardWidth={420}
                />
                {currentAnalysis && (
                  <div className='class-badge' style={{ background: colorFor(currentAnalysis.classification) }}>
                    {currentAnalysis.classification} {shortLabel(currentAnalysis.classification)}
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
            </div>

            <div className='player-bar bottom'>
              <div className={`player-dot ${bottomIsWhite ? 'white' : 'black'}`} />
              <span className='player-name'>{bottomName}</span>
              <span className='player-side'>{bottomIsWhite ? 'White' : 'Black'}</span>
            </div>

            <div className='board-controls'>
              <button type='button' className='btn btn-ghost' onClick={() => setCurrentPly(0)} disabled={currentPly === 0}>⏮</button>
              <button type='button' className='btn btn-ghost' onClick={() => setCurrentPly((p) => Math.max(0, p - 1))} disabled={currentPly === 0}>←</button>
              <button type='button' className='btn btn-ghost' onClick={() => setCurrentPly((p) => Math.min(history.length, p + 1))} disabled={currentPly >= history.length}>→</button>
              <button type='button' className='btn btn-ghost' onClick={() => setCurrentPly(history.length)} disabled={currentPly >= history.length}>⏭</button>
              <button type='button' className='btn btn-ghost' onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>↺</button>
              <button type='button' className='btn btn-analyze' onClick={runAnalysis} disabled={analyzing}>
                {analyzing ? `${progress}%` : analyses.length ? 'Re-analyse' : 'Analyse'}
              </button>
            </div>
            <p className='hint-keys'>← → move · ↑ start · ↓ end</p>
          </div>

          <div className='side-area'>
            <ClassificationPanel
              white={whiteCounts}
              black={blackCounts}
              whiteName={whiteName}
              blackName={blackName}
            />

            <div className='card'>
              <div className='card-title'>Evaluation</div>
              <EvalGraph analyses={analyses} currentPly={currentPly} onSelectPly={setCurrentPly} />
            </div>

            <div className='card moves-card'>
              <div className='card-title'>Moves</div>
              <div className='moves-pairs'>
                {pairs.map((p) => {
                  const aw = analyses[p.wi]
                  const ab = p.bi !== undefined ? analyses[p.bi] : undefined
                  const activeW = currentPly - 1 === p.wi
                  const activeB = p.bi !== undefined && currentPly - 1 === p.bi
                  return (
                    <div key={p.num} className='pair-row'>
                      <span className='pair-num'>{p.num}.</span>
                      <button
                        type='button'
                        className={`pair-move${activeW ? ' active' : ''}`}
                        onClick={() => setCurrentPly(p.wi + 1)}
                        style={aw && !activeW ? { borderColor: colorFor(aw.classification) + '88' } : undefined}
                      >
                        <span>{p.w}</span>
                        {aw && <span className='pair-cls' style={{ color: activeW ? '#fff' : colorFor(aw.classification) }}>{shortLabel(aw.classification)}</span>}
                      </button>
                      {p.b !== undefined && (
                        <button
                          type='button'
                          className={`pair-move${activeB ? ' active' : ''}`}
                          onClick={() => setCurrentPly((p.bi ?? 0) + 1)}
                          style={ab && !activeB ? { borderColor: colorFor(ab.classification) + '88' } : undefined}
                        >
                          <span>{p.b}</span>
                          {ab && <span className='pair-cls' style={{ color: activeB ? '#fff' : colorFor(ab.classification) }}>{shortLabel(ab.classification)}</span>}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {currentAnalysis && (
              <div className='card'>
                <div className='card-title'>This move</div>
                <div className='current-detail'>
                  <div className='current-meta'>
                    {(currentPly - 1) % 2 === 0 ? whiteName : blackName}
                    {' '}({(currentPly - 1) % 2 === 0 ? 'White' : 'Black'})
                  </div>
                  <div className='current-class' style={{ color: colorFor(currentAnalysis.classification) }}>
                    {currentAnalysis.classification} {shortLabel(currentAnalysis.classification)}
                  </div>
                  <div className='current-meta'>
                    Loss {currentAnalysis.lossPct.toFixed(1)}% win chance
                    {currentAnalysis.bestSan && <> · best <strong>{currentAnalysis.bestSan}</strong></>}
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
    Brilliant: '#00c7b0', Great: '#5b9bd5', Book: '#d4a574', Best: '#81b64c',
    Excellent: '#81b64c', Good: '#95b46a', Inaccuracy: '#f7c631', Mistake: '#e69f00',
    Miss: '#e67e22', Blunder: '#e74c3c',
  }
  return map[c] || '#aaa'
}

function shortLabel(c: Classification): string {
  const map: Partial<Record<Classification, string>> = {
    Brilliant: '!!', Great: '!', Best: '★', Excellent: '✓', Good: '✓',
    Inaccuracy: '?!', Mistake: '?', Miss: '✕', Blunder: '??', Book: '📖',
  }
  return map[c] || ''
}
