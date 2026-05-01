import { useState, useEffect } from 'react';
import { PixelText } from '../fonts/PixelText';
import { Answer } from '../components/answer';
import { Letters } from '../components/letters';
import { Description } from '../components/description';
import { Difficulty } from '../components/difficulty';
import { Interstitial } from '../components/interstitial';
import { Emoji } from '../components/emoji';
import type { ApiMovieResponse } from '../../shared/types';
import { showToast } from '@devvit/web/client';

interface GameProps {
  pageIndex: number;
  setPageIndex: (index: number) => void;
  gameData: ApiMovieResponse | null;
  guess: string[];
  setGuess: (g: string[]) => void;
  clicked: [number, number][];
  setClicked: (c: [number, number][]) => void;
  celebrating: boolean;
  setCelebrating: (c: boolean) => void;
  onCelebrate: () => void;
  onReset: () => void;
  setPage: (page: 'cover' | 'game' | 'leaderboard' | 'preferences') => void;
  setGameData?: (data: ApiMovieResponse | null) => void;
}

export function Game({
  pageIndex,
  setPageIndex,
  gameData,
  guess,
  setGuess,
  clicked,
  setClicked,
  celebrating,
  setCelebrating,
  onCelebrate,
  onReset,
  setPage,
  setGameData,
}: GameProps) {
  const [emojiMode, setEmojiMode] = useState(false);
  const [hints, setHints] = useState(0);
  const [hinted, setHinted] = useState(false);

  useEffect(() => {
    if (celebrating && gameData) {
      // Call celebrate API
      fetch('/api/celebrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieHash: gameData.selected.hash,
          difficulty: gameData.difficulty,
        }),
      }).catch(() => {});
    }
  }, [celebrating]);

  if (!celebrating && !gameData) {
    return (
      <div className="relative w-full h-full bg-[#570606] flex items-center justify-center">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/starburst.jpg')" }} />
        <img src="/popcorntime.gif" alt="loading" width={150} height={150} />
      </div>
    );
  }

  function addLetter(letter: string | null, index?: [number, number]) {
    setCelebrating(false);
    if (letter === null) {
      setHints(0);
      setGuess([]);
      setClicked([]);
      return;
    }

    const newGuess = [...guess, letter];
    if (!gameData) return;

    const replacedName = gameData.selected.name.replace(/[^a-z]/gi, '').toUpperCase();
    const newGuessStr = newGuess.join('').toUpperCase();

    if (replacedName === newGuessStr) {
      setGuess(newGuess);
      if (index) setClicked([...clicked, index]);
      onCelebrate();
    } else if (compareStrings(replacedName, newGuessStr)) {
      const spliced = [...newGuess.slice(0, -2), newGuess[newGuess.length - 1]];
      if (replacedName.startsWith(spliced.join('').toUpperCase())) {
        spliced.join('').toUpperCase().startsWith(replacedName)
          ? onCelebrate()
          : setCelebrating(false);
        setGuess(spliced);
        if (index) setClicked([...clicked.slice(0, -1), index]);
      } else {
        setGuess([]);
        setClicked([]);
        if (!hinted) {
          showToast('NOTE: Guess Full Name with numbers (example...Jaws Two)');
          setHinted(true);
        } else {
          showToast('WHOOPS: Going down the wrong track. Resetting all Letters!');
        }
      }
    } else {
      setGuess(newGuess);
      if (index) setClicked([...clicked, index]);
    }
  }

  function compareStrings(name: string, guessStr: string): boolean {
    const shorterLength = Math.min(name.length + 1, guessStr.length);
    let mismatched = false;
    for (let i = 0; i < shorterLength; i++) {
      if (mismatched) return true;
      if (name[i] !== guessStr[i]) mismatched = true;
    }
    return false;
  }

  if (celebrating) {
    return (
      <div className="relative w-full h-full bg-[#570606]">
        <img src="/confetti.gif" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="relative z-10 flex flex-col items-center h-full w-full gap-2 p-4">
          <div className="w-full flex justify-center mt-4">
            {gameData && (
              <div className="bg-[#FFD5C6] rounded-full w-4/5 h-6 flex items-center">
                <div
                  className="h-6 rounded-full flex items-center"
                  style={{
                    width: `${gameData.difficulty}%`,
                    backgroundColor:
                      gameData.difficulty < 30
                        ? '#8B2020'
                        : gameData.difficulty < 60
                        ? '#A66F00'
                        : '#246B32',
                  }}
                >
                  <div className="flex items-center gap-2 px-2">
                    <img src="/mcg.gif" alt="" width={16} height={16} />
                    <PixelText size={1} color="white">
                      {`Added ${gameData.difficulty < 30 ? '3' : gameData.difficulty < 60 ? '2' : '1'} points to leaderboard for solving on ${gameData.difficulty < 30 ? 'HARD' : gameData.difficulty < 60 ? 'MODERATE' : 'EASY'} difficulty!`}
                    </PixelText>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex-1 w-full max-w-full flex justify-center">
            <div className="relative w-full max-w-[90%] h-full max-h-[50%]">
              <img src="/pixelit.png" alt="" className="absolute inset-0 w-full h-full object-fill" />
              {gameData && (
                <div className="relative z-10 w-full h-full">
                  <Interstitial
                    movie={gameData.selected.name}
                    description={gameData.selected.funfact}
                    loading={false}
                  />
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-sm"
              onClick={() => setPageIndex(pageIndex + 1)}
            >
              Share On Sub
            </button>
          <button
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded text-sm"
              onClick={() => {
                setPageIndex(pageIndex + 1);
                fetch('/api/movie')
                  .then((r) => r.json())
                  .then((d: ApiMovieResponse) => {
                    if (setGameData) setGameData(d);
                    setGuess([]);
                    setClicked([]);
                    setCelebrating(false);
                    setPage('game');
                  });
              }}
            >
              Pop more 🍿
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#570606]">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/starburst.jpg')" }} />
      <div className="relative z-10 flex flex-col items-center h-full w-full gap-2 p-2">
        {gameData && <Difficulty progress={gameData.difficulty} />}
        {gameData && (
          <Answer name={gameData.selected.name} guess={guess} />
        )}
        <div className="relative flex-1 w-full flex items-center justify-center">
          <img
            src="/pixelitanime.gif"
            alt=""
            className="absolute h-1/2 w-[90%] object-fill"
            style={{ maxHeight: '50%', maxWidth: '90%' }}
          />
          {gameData && !emojiMode && (
            <div className="relative z-10 w-[90%] max-h-[calc(50%-0.5rem)] overflow-y-auto">
              <Description text={gameData.selected.description} />
            </div>
          )}
          {gameData && emojiMode && (
            <div className="relative z-10 w-[90%]">
              <Emoji emoji={gameData.emoji} />
            </div>
          )}
        </div>
        {gameData && (
          <Letters
            clicked={clicked}
            actual={gameData.selected.name}
            similar={gameData.similar}
            guess={guess}
            addLetter={addLetter}
          />
        )}
        <div className="flex gap-4">
          <button
            className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
            onClick={() => { onReset(); setPage('cover'); }}
          >
            🏠 Home
          </button>
          <button
            className={`px-3 py-1 rounded text-sm ${emojiMode ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-500 hover:bg-gray-600'} text-white`}
            onClick={() => setEmojiMode(!emojiMode)}
          >
            💡 Emojify
          </button>
          <button
            className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
            onClick={() => {
              onReset();
              setPageIndex(pageIndex + 1);
            }}
          >
            🍿 Skip...
          </button>
        </div>
      </div>
    </div>
  );
}
