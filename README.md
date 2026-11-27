# Chess Match Analyzer

Client-side chess game analyzer.

- Paste PGN or upload a `.pgn` file
- Board + move navigation
- Full-game Stockfish analysis
- Move classifications (Brilliant / Great / Book / Best / Excellent / Good / Inaccuracy / Mistake / Miss / Blunder)
- Player names from PGN headers (`[White]` / `[Black]`), falls back to **Unknown**
- Classification badge on the board for the current move
- Red arrow showing the engine's best move when the played move is a Blunder / Mistake / Miss

## Add Stockfish 19 (required)

1. Download **Stockfish 19 lite single-threaded** from  
   https://github.com/nmrugg/stockfish.js/releases  
   (files named similar to `stockfish-19-lite-single.js` + `.wasm`)

2. Put them here:

```
public/stockfish/stockfish-19-lite-single.js
public/stockfish/stockfish-19-lite-single.wasm
```

3. If your filenames differ, edit `ENGINE_PATH` in `src/stockfish.ts`.

The engine runs entirely in the browser (Web Worker). No game data is sent to a server.

## Chess.com / Lichess links

Direct URL loading was removed — Chess.com (and most sites) block CORS for single-game PGN endpoints.  
**Use:** open the game → Share / Download PGN → paste or upload here.

## Dev

```bash
npm install
npm run dev
```

## Deploy (Vercel)

Push to the connected repo; Vercel rebuilds automatically once Stockfish files are present.

## Classification notes

Classifications use win-probability loss vs the engine best move (logistic conversion of centipawns).  
Book moves are currently a simple early-game heuristic. True Brilliant (sound sacrifice) detection is simplified and can be improved later.
