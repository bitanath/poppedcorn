interface AnswerProps {
  name: string;
  guess: string[];
}

export function Answer({ name, guess }: AnswerProps) {
  const formatted = name.toUpperCase().replace(/[^A-Z]/g, ' ');
  const noSpaces = name.toUpperCase().replace(/[^A-Z]/g, '');
  let incorrect = false;
  let counter = 0;
  const result: JSX.Element[] = [];

  for (const [index, letter] of [...formatted].entries()) {
    if (/[^A-Z]/g.test(letter)) {
      result.push(
        <div key={`spacer-${index}`} className="w-5 h-10" />
      );
    } else {
      if (guess.at(counter)) {
        if (noSpaces.charAt(counter).toUpperCase() === guess.at(counter)?.toUpperCase() && !incorrect) {
          result.push(
            <button
              key={`letter-${index}`}
              className="w-5 h-10 bg-green-600 text-white rounded flex items-center justify-center font-bold"
              disabled
            >
              {guess.at(counter)?.toUpperCase()}
            </button>
          );
        } else if (!incorrect) {
          incorrect = true;
          result.push(
            <button
              key={`letter-${index}`}
              className="w-5 h-10 bg-red-600 text-white rounded flex items-center justify-center font-bold"
              disabled
            >
              {guess.at(counter)?.toUpperCase()}
            </button>
          );
        } else {
          result.push(<div key={`empty-${index}`} className="w-5 h-10" />);
        }
      } else {
        result.push(<div key={`empty-${index}`} className="w-5 h-10" />);
      }
      counter++;
    }
  }

  return (
    <div className={`flex gap-1 h-12 w-[90%] p-1 items-center ${guess.length < 16 ? 'justify-center' : 'justify-end'}`}>
      {result}
    </div>
  );
}
