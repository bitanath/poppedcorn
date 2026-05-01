import { useState, useEffect } from 'react';
import { PixelText } from '../fonts/PixelText';
import type { ApiMovieResponse } from '../../shared/types';

interface CoverProps {
  setPage: (page: 'cover' | 'game' | 'leaderboard' | 'preferences') => void;
  startGame: (data: ApiMovieResponse) => void;
}

export function Cover({ setPage, startGame }: CoverProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ApiMovieResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState('0.0.3');

  const loadMovie = () => {
    setLoading(true);
    setError(null);
    fetch('/api/movie')
      .then(res => res.json())
      .then((d: ApiMovieResponse) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load movie. Please try again.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadMovie();
  }, []);

  return (
    <div className="relative w-full h-full bg-[#570606] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/starburst.jpg')" }}
      />
      <div className="relative z-10 flex flex-col items-center gap-2 text-white">
        {error ? (
          <div className="flex flex-col items-center gap-4">
            <PixelText size={2} color="#ffffff">{error}</PixelText>
            <button
              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-bold"
              onClick={loadMovie}
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <img src="/popcorntime.gif" alt="loading" width={150} height={150} />
        ) : (
          <>
            {data && (
              <div className="flex gap-1 text-sm">
                <PixelText size={1} color="#ffffff">Hi, </PixelText>
                <PixelText size={1} color="#7193FF">
                  {data.username === 'Guest' ? data.username : `u/${data.username}!`}
                </PixelText>
                <PixelText size={1} color="#ffffff">Ready to...</PixelText>
              </div>
            )}
            <div className="flex flex-col items-center">
              <img src="/logo_no_text.png" alt="logo" width={128} height={128} />
              <div className="flex gap-1">
                <PixelText size={6} color="#ffffff">GUESS THAT</PixelText>
              </div>
              <div className="flex gap-1">
                <PixelText size={7} color="#FF4500">MOVIE</PixelText>
                <PixelText size={7} color="#FF4500">_</PixelText>
              </div>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex gap-1">
                <PixelText size={2} color="#ffffff">From this horrible,</PixelText>
              </div>
              <div className="flex gap-1">
                <PixelText size={2} color="#ffffff">terrible, no good </PixelText>
                <PixelText size={2} color="#7193FF">plot summary</PixelText>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-xs">Ver. {version}</span>
            </div>
            <div className="flex gap-4">
              <button
                className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded"
                onClick={() => setPage('leaderboard')}
              >
                ⭐️ Leaderboard
              </button>
              <button
                className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded"
                onClick={() => setPage('preferences')}
              >
                ⚙️ Preferences
              </button>
              <button
                className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-bold"
                disabled={loading}
                onClick={() => {
                  if (data) startGame(data);
                  else setPage('game');
                }}
              >
                🍿 Let's Plaaaay!
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
