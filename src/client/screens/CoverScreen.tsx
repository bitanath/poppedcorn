import { context, requestExpandedMode } from '@devvit/web/client';
import type { MouseEvent } from 'react';
import {
  HStack,
  PixelButton,
  PixelImage,
  PixelText,
  VStack,
  assetUrls,
  palette,
} from '../ui';

export function CoverScreen() {
  const username = context?.username;

  const launch = (event: MouseEvent<HTMLButtonElement>, openLeaderboard = false) => {
    try {
      if (openLeaderboard) {
        window.sessionStorage.setItem('pc-open-leaderboard', '1');
      } else {
        window.sessionStorage.removeItem('pc-open-leaderboard');
      }
    } catch {
      // sessionStorage can be unavailable in sandboxed webviews; harmless.
    }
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
          opacity: 0.8,
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 50% 40%, rgba(255,69,0,0.2), transparent 62%)',
          pointerEvents: 'none',
        }}
      />
      <VStack
        alignment="center middle"
        gap="xsmall"
        paddingX="small"
        paddingY="medium"
        width="100%"
        maxWidth={560}
        minHeight={300}
        style={{ position: 'relative', zIndex: 1, justifyContent: 'center' }}
      >
        {username ? (
          <HStack gap="xsmall" wrap alignment="center middle">
            <PixelText size={1} color="#ffffff">
              HIYO
            </PixelText>
            <PixelText size={1} color={palette.blue}>
              {`u/${username}!`}
            </PixelText>
            <PixelText size={1} color="#ffffff">
              ARE YOU READY TO...
            </PixelText>
          </HStack>
        ) : (
          <PixelText size={1} color="#ffffff">
            ARE YOU READY TO...
          </PixelText>
        )}

        <PixelImage asset="logoNoText" width={96} height={96} alt="Popped Corn" />

        <VStack gap="none" alignment="center middle" width="100%">
          <PixelText size={5} color="#ffffff">
            GUESS THAT
          </PixelText>
          <HStack gap="xsmall" alignment="center middle">
            <PixelText size={6} color={palette.orange}>
              MOVIE
            </PixelText>
            <PixelText size={6} color={palette.orange}>
              _
            </PixelText>
          </HStack>
        </VStack>

        <VStack gap="none" alignment="center middle" width="100%">
          <PixelText size={2} color="#ffffff">
            FROM THIS HORRIBLE,
          </PixelText>
          <HStack gap="xsmall" wrap alignment="center middle">
            <PixelText size={2} color="#ffffff">
              TERRIBLE, NO GOOD
            </PixelText>
            <PixelText size={2} color={palette.blue}>
              PLOT SUMMARY
            </PixelText>
          </HStack>
        </VStack>

        <HStack gap="small" wrap alignment="center middle" style={{ marginTop: 4 }}>
          <PixelButton
            appearance="media"
            size="sm"
            icon="goldTrophy"
            onPress={(e) => launch(e, true)}
          >
            View Leaderboard
          </PixelButton>
          <PixelButton
            appearance="primary"
            size="sm"
            icon="popcorn"
            onPress={(e) => launch(e)}
          >
            Let&apos;s Gooooo!
          </PixelButton>
        </HStack>
      </VStack>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 10,
          zIndex: 1,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <PixelText size={1} color="rgba(255, 255, 255, 0.65)">
          {`V${context.appVersion}`}
        </PixelText>
      </div>
    </div>
  );
}
