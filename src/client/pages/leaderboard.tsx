import { useState, useEffect } from 'react';
import { PixelText } from '../fonts/PixelText';
import type { Leader } from '../../shared/types';

interface LeaderboardProps {
  setPage: (page: 'cover' | 'game' | 'leaderboard' | 'preferences') => void;
}

export function Leaderboard({ setPage }: LeaderboardProps) {
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<Leader[]>([]);
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then(res => res.json())
      .then((d: { leaderboard: Leader[] }) => {
        setLeaderboard(d.leaderboard || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [refreshIndex]);

  const formatRank = (rank: number) => rank.toFixed(0).padStart(2, ' ') + '.';

  const formatGlyphText = (inputText: string, maxWidth: number = 120) => {
    const text = 'u/' + inputText;
    if (text.length * 8 <= maxWidth) return text + ' '.repeat(Math.ceil((maxWidth - text.length * 8) / 8));
    return text.slice(0, Math.floor(maxWidth / 8) - 3) + '...';
  };

  if (loading) {
    return (
      <div className="relative w-full h-full bg-[#570606] flex items-center justify-center">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/starburst.jpg')" }} />
        <img src="/popcorntime.gif" alt="loading" width={150} height={150} />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#570606] flex items-center justify-center">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/starburst.jpg')" }} />
      <div className="relative z-10 flex flex-col items-center gap-2 w-full h-full p-4">
        <div className="w-4/5 h-[85%] bg-black/30 rounded-2xl flex flex-col">
          <div className="h-[10%] w-full flex items-center gap-2 bg-black/10 px-4">
            <img src="/mcg.gif" alt="" width={32} height={32} />
            <PixelText size={3} color="#ffffff">TOP 10 LEADERBOARD</PixelText>
            <img src="/mcg.gif" alt="" width={32} height={32} />
          </div>
          <div className="flex-1 w-full overflow-y-auto">
            {leaderboard.map((leader, index) => (
              <div
                key={leader.id}
                className={`flex items-center h-[9%] w-full gap-2 px-4 ${index % 2 === 0 ? 'bg-black/50' : 'bg-black/10'}`}
              >
                <div className="flex items-center gap-2 w-[85%]">
                  <span className="text-white text-sm">{formatRank(leader.rank)}</span>
                  <img
                    src={leader.avatar}
                    alt=""
                    width={18}
                    height={18}
                    className="rounded-full cursor-pointer"
                    onClick={() => window.open(leader.url, '_blank')}
                  />
                  <PixelText size={2} color="#ffffff">
                    {formatGlyphText(leader.name, 120)}
                  </PixelText>
                </div>
                <div className="flex items-center justify-end gap-2 w-[15%] max-w-[120px]">
                  <PixelText size={2} color="#ffffff">{leader.score.toFixed(0)}</PixelText>
                  {index === 0 && <img src="/gold_trophy.png" alt="" width={18} height={18} />}
                  {index === 1 && <img src="/silver_trophy.png" alt="" width={18} height={18} />}
                  {index === 2 && <img src="/bronze_trophy.png" alt="" width={18} height={18} />}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-4">
          <button className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded" onClick={() => setPage('cover')}>
            🏠 Home
          </button>
          <button className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded" onClick={() => setRefreshIndex(i => i + 1)}>
            🔄 Refresh
          </button>
        </div>
      </div>
    </div>
  );
}
