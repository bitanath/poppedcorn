import { context, requestExpandedMode } from '@devvit/web/client';
import type { MouseEvent } from 'react';
import { PixelButton, PixelFrame, PixelParagraph, VStack, assetUrls } from '../ui';

interface DailyPostData {
  dailyPost?: boolean | undefined;
  dailyClue?: string | undefined;
  dailyEmoji?: string | string[] | undefined;
  dailyMovieHash?: string | undefined;
  dailyDate?: string | undefined;
}

function readDailyPostData(): DailyPostData {
  const raw = context.postData as Record<string, unknown> | undefined;
  if (!raw) return {};
  const emoji = raw.dailyEmoji;
  return {
    dailyPost: raw.dailyPost === true,
    dailyClue: typeof raw.dailyClue === 'string' ? raw.dailyClue : undefined,
    dailyEmoji:
      typeof emoji === 'string' || Array.isArray(emoji)
        ? (emoji as string | string[])
        : undefined,
    dailyMovieHash: typeof raw.dailyMovieHash === 'string' ? raw.dailyMovieHash : undefined,
    dailyDate: typeof raw.dailyDate === 'string' ? raw.dailyDate : undefined,
  };
}

export function DailyClueScreen() {
  const data = readDailyPostData();
  const clue = data.dailyClue ?? 'GUESS TODAY\'S MOVIE!';
  const emoji = Array.isArray(data.dailyEmoji)
    ? data.dailyEmoji.join(' ')
    : (data.dailyEmoji ?? '');

  const launch = (event: MouseEvent<HTMLButtonElement>) => {
    requestExpandedMode(event.nativeEvent, 'game');
  };

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100%',
        width: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(180deg, #3d0a0a 0%, #2a0303 100%)',
      }}
    >
      <img
        src={assetUrls.starburst}
        alt=""
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.7,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 460,
          margin: '0 auto',
          padding: '20px 16px',
        }}
      >
        <VStack gap="medium" alignment="center middle" width="100%">
          <PixelFrame animated width="100%">
            <VStack gap="small" alignment="center middle" width="100%">
              <PixelParagraph
                text={clue}
                size={2}
                color="#000000"
                align="center"
                maxChars={30}
              />
              {emoji ? (
                <div
                  aria-label="Emoji hints"
                  style={{
                    fontSize: 26,
                    lineHeight: 1.25,
                    letterSpacing: 4,
                    textAlign: 'center',
                  }}
                >
                  {emoji}
                </div>
              ) : null}
            </VStack>
          </PixelFrame>
          <PixelButton appearance="primary" size="md" icon="popcorn" onPress={launch}>
            Play In Popped Corn
          </PixelButton>
        </VStack>
      </div>
    </div>
  );
}
