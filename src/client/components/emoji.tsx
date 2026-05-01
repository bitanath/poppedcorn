interface EmojiProps {
  emoji: string[];
  height?: number;
  width?: number;
}

export function Emoji({ emoji, height, width }: EmojiProps) {
  if (emoji.length < 4) {
    return <span className="text-white text-4xl">Image Hint Here</span>;
  }

  return (
    <div className="flex items-center gap-8 w-full" style={{ height, width }}>
      <div className="flex flex-col gap-2 h-full w-1/4 p-2">
        <span className="text-4xl font-bold">{emoji.slice(0, 2).join('')}</span>
        <span className="text-4xl font-bold">{emoji.slice(2, 4).join('')}</span>
      </div>
      <div className="flex-1 h-full flex items-center justify-center">
        <span className="text-white text-3xl">Image Hint Here</span>
      </div>
      <div className="flex flex-col gap-2 h-full w-1/4 p-2">
        <span className="text-4xl font-bold">{emoji.slice(2, 4).join('')}</span>
        <span className="text-4xl font-bold">{emoji.slice(0, 2).join('')}</span>
      </div>
    </div>
  );
}
