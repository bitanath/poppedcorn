interface DifficultyProps {
  progress: number;
}

export function Difficulty({ progress }: DifficultyProps) {
  const color =
    progress < 30 ? '#8B2020' : progress < 60 ? '#A66F00' : '#246B32';
  const trophy =
    progress < 30
      ? '/gold_trophy.png'
      : progress < 60
      ? '/silver_trophy.png'
      : '/bronze_trophy.png';
  const label = progress < 30 ? 'HARD' : progress < 60 ? 'MODERATE' : 'EASY';

  return (
    <div className="bg-[#FFD5C6] rounded-full w-4/5 h-6">
      <div className="relative h-full w-full">
        <div
          className="h-6 rounded-full flex items-center px-2"
          style={{
            width: `${progress}%`,
            backgroundColor: color,
          }}
        >
          <div className="flex-grow" />
        </div>
        <div className="absolute inset-0 flex items-center gap-2 justify-center">
          <img src={trophy} alt="" width={16} height={16} />
          <span className="text-black text-xs">
            {label} ({progress.toFixed(0)}% solved)
          </span>
        </div>
      </div>
    </div>
  );
}
