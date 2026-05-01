interface DescriptionProps {
  text: string;
  height?: number;
  width?: number;
}

export function Description({ text, height, width }: DescriptionProps) {
  const lines = breakIntoLines(text);

  return (
    <div className="flex flex-col gap-1" style={{ height, width }} >
      {lines.map((line, i) => (
        <DescriptionLine key={i} text={line} />
      ))}
    </div>
  );
}

function DescriptionLine({ text }: { text: string }) {
  // Simple text rendering - in a real app you'd use proper pixel rendering
  return <span className="text-white text-sm">{text}</span>;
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
