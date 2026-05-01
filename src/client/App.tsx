import { useState } from 'react';
import { Cover } from './pages/cover';
import { Game } from './pages/game';
import { Leaderboard } from './pages/leaderboard';
import { Preferences } from './pages/preferences';
import type { ApiMovieResponse } from '../shared/types';

export type Page = 'cover' | 'game' | 'leaderboard' | 'preferences';

export default function App() {
  const [page, setPage] = useState<Page>('cover');
  const [pageIndex, setPageIndex] = useState(0);
  const [gameData, setGameData] = useState<ApiMovieResponse | null>(null);
  const [guess, setGuess] = useState<string[]>([]);
  const [clicked, setClicked] = useState<[number, number][]>([]);
  const [celebrating, setCelebrating] = useState(false);

  function startGame(data: ApiMovieResponse) {
    setGameData(data);
    setGuess([]);
    setClicked([]);
    setCelebrating(false);
    setPage('game');
  }

  function handleCelebrate() {
    setCelebrating(true);
  }

  function resetGuess() {
    setGuess([]);
    setClicked([]);
    setCelebrating(false);
  }

  switch (page) {
    case 'cover':
      return <Cover setPage={setPage} startGame={startGame} />;
    case 'game':
      return (
        <Game
          pageIndex={pageIndex}
          setPageIndex={setPageIndex}
          gameData={gameData}
          guess={guess}
          setGuess={setGuess}
          clicked={clicked}
          setClicked={setClicked}
          celebrating={celebrating}
          setCelebrating={setCelebrating}
          onCelebrate={handleCelebrate}
          onReset={resetGuess}
          setPage={setPage}
          setGameData={setGameData}
        />
      );
    case 'leaderboard':
      return <Leaderboard setPage={setPage} />;
    case 'preferences':
      return <Preferences setPage={setPage} />;
    default:
      return <Cover setPage={setPage} startGame={startGame} />;
  }
}
