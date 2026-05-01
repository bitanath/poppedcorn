interface InterstitialProps {
  movie: string;
  loading: boolean;
  description: string;
  height?: number;
  width?: number;
}

export function Interstitial({ movie, loading, description, height, width }: InterstitialProps) {
  const lines = breakIntoLines(description, 0.9 * 36);

  const getImageName = (name: string): string => {
    const sanitized = name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return `posters/${sanitized}.jpg`;
  };

  return (
    <div className="flex gap-0 items-start w-full h-full p-2">
      <div className="h-full flex items-start">
        {!loading && (
          <img
            src={getImageName(movie)}
            alt={movie}
            style={{
              height: height ? height * 0.5 : 'auto',
              width: height ? height * 0.5 * 0.75 : 'auto',
              objectFit: 'contain',
            }}
          />
        )}
        {loading && (
          <img
            src="/popcorntime.gif"
            alt=""
            style={{
              height: height ? height * 0.5 * 0.75 : 'auto',
              width: height ? height * 0.5 * 0.75 : 'auto',
            }}
          />
        )}
      </div>
      <div className="flex-1 flex flex-col gap-2 p-2">
        <span className="text-white text-sm">Loading...</span>
        {lines.map((line, i) => (
          <span key={i} className="text-white text-sm">{line}</span>
        ))}
      </div>
    </div>
  );
}

export function breakIntoLines(text: string, maxLength = 36): string[] {
  const words = text.split(' ').filter((w) => w.length > 0);
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const nextWord = words[i + 1];
    const wouldExceed = (currentLine + (currentLine ? ' ' : '') + word).length > maxLength;
    const hasPunctuationPair =
      word.match(/[.,!?]$/) && nextWord?.match(/^[.,!?]/);

    if (!wouldExceed && !hasPunctuationPair) {
      currentLine = currentLine ? `${currentLine} ${word}` : word;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}
