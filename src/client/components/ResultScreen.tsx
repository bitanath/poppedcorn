import type { SubmitResponse } from '../../shared/api';
import {
  CabinetFrame,
  HStack,
  PixelButton,
  PixelImage,
  PixelLink,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  VStack,
  palette,
} from '../ui';

interface ResultScreenProps {
  result: SubmitResponse;
  loggedIn: boolean;
  onNext: () => void;
  onLeaderboard: () => void;
  onLogin: () => void;
}

export function ResultScreen(props: ResultScreenProps) {
  const { result, loggedIn, onNext, onLeaderboard, onLogin } = props;
  const { correct, points, solution, levelUp, message } = result;

  return (
    <Screen celebrate={correct} gap="medium">
      <PixelPanel tone={correct ? 'gold' : 'darker'} padding="medium" fullWidth>
        <VStack gap="small" alignment="center middle" width="100%">
          <PixelText
            size={4}
            color={correct ? palette.gold : result.expired ? palette.danger : palette.cream}
          >
            {correct ? 'CORRECT!' : result.expired ? "TIME'S UP!" : 'NOT QUITE!'}
          </PixelText>
          {correct && points > 0 ? (
            <PixelText size={3} color={palette.green}>
              {`+${points} POINTS`}
            </PixelText>
          ) : null}
          {levelUp ? (
            <PixelText size={2} color={palette.gold}>
              LEVEL UP! +1 TIME BOOST
            </PixelText>
          ) : null}
          {message ? (
            <PixelParagraph text={message} size={1} color={palette.creamDim} align="center" />
          ) : null}
          {!loggedIn ? (
            <PixelLink onPress={onLogin} size={1} color={palette.gold}>
              SIGN IN TO SAVE YOUR PROGRESS
            </PixelLink>
          ) : null}
        </VStack>
      </PixelPanel>

      {correct && solution ? (
        <PixelPanel tone="dark" padding="medium" fullWidth>
          <VStack gap="small" alignment="center middle" width="100%">
            <CabinetFrame className="pc-result-frame">
              <div className="pc-result-window">
                <PixelImage
                  src={solution.pixellated}
                  alt={solution.name}
                  width="100%"
                  height="100%"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: 'scale(1.25)',
                    transformOrigin: 'center',
                  }}
                  pixelated
                />
              </div>
            </CabinetFrame>
            <PixelText size={1} color={palette.gold}>
              THE MOVIE WAS
            </PixelText>
            <PixelParagraph text={solution.name} size={3} color={palette.cream} align="center" />
            <PixelParagraph
              text={`"${solution.clue.toUpperCase()}"`}
              size={1}
              color={palette.creamDim}
              align="center"
            />
            {solution.funfact ? (
              <VStack gap="xsmall" width="100%" alignment="center middle">
                <PixelText size={1} color={palette.gold}>
                  FUN FACT
                </PixelText>
                <PixelParagraph
                  text={solution.funfact}
                  size={2}
                  color={palette.cream}
                  align="left"
                />
              </VStack>
            ) : null}
          </VStack>
        </PixelPanel>
      ) : (
        <PixelPanel tone="dark" padding="medium" fullWidth>
          <PixelParagraph
            text="NO SPOILERS! THE MOVIE WILL REMAIN A MYSTERY FOR NOW - TRY THE NEXT ONE!"
            size={1}
            color={palette.creamDim}
            align="center"
          />
        </PixelPanel>
      )}

      <HStack gap="small" alignment="center middle" justify="space-between" width="100%">
        <PixelButton appearance="media" size="sm" icon="mcg" onPress={onLeaderboard}>
          Leaderboard
        </PixelButton>
        <PixelButton appearance="primary" size="sm" icon="popcorn" onPress={onNext}>
          Next Movie
        </PixelButton>
      </HStack>
    </Screen>
  );
}
