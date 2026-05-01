import { useState, useEffect } from 'react';
import { PixelText } from '../fonts/PixelText';

interface CoverProps {
  setPage: (page: 'cover' | 'leaderboard') => void;
}

export function Cover({ setPage }: CoverProps) {
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState<string>('Guest');
  const [error, setError] = useState<string | null>(null);


  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch('/api/user')
      .then(res => res.json())
      .then((d: { username: string }) => {
        setUsername(d.username || 'Guest');
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load user info. Please try again.');
        setLoading(false);
      });
  }, []);

   return (
    <div className="relative w-full h-screen bg-[#570606] flex items-center justify-center" style={{minHeight: '100vh'}}>
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('starburst.jpg')" }}
      />
      <div className="relative z-10 flex flex-col items-center gap-2 text-white">
        {error ? (
          <div className="flex flex-col items-center gap-4">
            <PixelText size={2} color="#ffffff">{error}</PixelText>
            <button
              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded font-bold"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <img src="/popcorntime.gif" alt="loading" width={150} height={150} />
        ) : (
          <>
            <div className="flex gap-1 text-sm">
              <PixelText size={1} color="#ffffff">Hi, </PixelText>
              <PixelText size={1} color="#7193FF">
                {username === 'Guest' ? username : `u/${username}!`}
              </PixelText>
            </div>
            <div className="flex flex-col items-center">
              <img src="/logo_no_text.png" alt="logo" width={128} height={128} />
              <div className="flex gap-1">
                <PixelText size={6} color="#000000">GUESS THAT</PixelText>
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
              <span className="text-xs">Ver. {100}</span>
            </div>
            <div className="flex gap-4">
              <button
                className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded"
                onClick={() => setPage('leaderboard')}
              >
                ⭐️ Leaderboard
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
