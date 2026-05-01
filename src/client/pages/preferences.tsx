import { PixelText } from '../fonts/PixelText';

interface PreferencesProps {
  setPage: (page: 'cover' | 'game' | 'leaderboard' | 'preferences') => void;
}

export function Preferences({ setPage }: PreferencesProps) {
  const howTos = [{}, {}, {}];

  return (
    <div className="relative w-full h-full bg-[#570606] flex items-center justify-center">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/starburst.jpg')" }} />
      <div className="relative z-10 flex flex-col items-center gap-2 w-full h-full p-4">
        <div className="w-4/5 h-[85%] bg-black/30 rounded-2xl flex flex-col">
          <div className="h-[10%] w-full flex items-center gap-2 bg-black/10 px-4">
            <img src="/croppedbulb.gif" alt="" width={24} height={48} />
            <PixelText size={3} color="#ffffff">HOW TO PLAY</PixelText>
            <img src="/croppedbulb.gif" alt="" width={24} height={48} />
          </div>
          <div className="flex-1 w-full overflow-y-auto">
            {howTos.map((_, index) => (
              <div key={index} className={`flex items-center h-[30%] w-full gap-2 px-4 ${index % 2 === 0 ? 'bg-black/50' : 'bg-black/10'}`}>
                <div className="w-[15%] flex items-center">
                  <PixelText size={2} color="#ffffff">WIP</PixelText>
                </div>
                <div className="w-[85%] flex items-center">
                  <PixelText size={2} color="#ffffff">Images here</PixelText>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-4">
          <button className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded" onClick={() => setPage('cover')}>
            🏠 Back Home
          </button>
          <button className="bg-gray-600 hover:bg-gray-500 text-white px-4 py-2 rounded" onClick={() => setPage('game')}>
            🍿 Let's Plaaay!
          </button>
        </div>
      </div>
    </div>
  );
}
