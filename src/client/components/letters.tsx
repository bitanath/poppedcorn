interface LettersProps {
  clicked: [number, number][];
  actual: string;
  similar: string[];
  guess: string[];
  addLetter: (letter: string, index: [number, number]) => void;
}

export function Letters({ clicked, actual, similar, guess, addLetter }: LettersProps) {
  const allLetterHints = findRequiredLetters(actual, similar);
  const batchedLetterHints = createLetterBatches(allLetterHints);

  return (
    <div className="flex flex-col gap-1 h-[136px] max-h-[136px] min-h-[136px] items-center">
      {batchedLetterHints.map((batch, j) => (
        <div key={`batch-${j}`} className="flex gap-1 items-center">
          {batch.map((letter, i) => {
            const isClicked = findPair(guess.length, clicked, j, i);
            const isSecondary = i % 2 === 1;
            return (
              <button
                key={`letter-${j}-${i}`}
                className={`w-10 h-10 rounded text-white font-bold ${
                  isSecondary
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                } ${isClicked ? 'opacity-50 cursor-not-allowed' : ''}`}
                disabled={isClicked}
                onClick={() => addLetter(letter, [j, i])}
              >
                {letter.toUpperCase()}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function findPair(guessLength: number, arr: [number, number][], num1: number, num2: number): boolean {
  if (guessLength < 1) return false;
  return arr.some(([first, second]) => first === num1 && second === num2);
}

export function createLetterBatches(letters: string[]): string[][] {
  const maxBatchSize = 14;
  const batches: string[][] = [];
  const remaining = [...letters];

  while (remaining.length > 0) {
    batches.push(remaining.splice(0, maxBatchSize));
  }
  return batches;
}

function findRequiredLetters(sentence: string, otherSentences: string[]): string[] {
  const cleanSentence = sentence.toLowerCase().replace(/[^a-z]/g, '');
  const cleanOthers = otherSentences.map((s) => s.toLowerCase().replace(/[^a-z]/g, ''));

  const mainLetterCount = new Map<string, number>();
  for (const char of cleanSentence) {
    mainLetterCount.set(char, (mainLetterCount.get(char) || 0) + 1);
  }

  let bestCombo: string[] = [];
  let minTotal = Infinity;

  for (const other of cleanOthers) {
    const pool: string[] = [];
    const combined = cleanSentence + other;
    for (const char of combined) pool.push(char);

    if (pool.length < minTotal) {
      minTotal = pool.length;
      bestCombo = pool;
    }
  }

  if (minTotal > 28) return cleanSentence.split('').sort();
  return bestCombo.sort();
}
