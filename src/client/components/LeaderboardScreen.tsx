import { useCallback, useEffect, useState } from 'react';
import type { LeaderboardEntry, LeaderboardResponse } from '../../shared/api';
import { gameApi } from '../api';
import {
  HStack,
  PixelButton,
  PixelIcon,
  PixelImage,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  Spacer,
  VStack,
  palette,
} from '../ui';

interface LeaderboardScreenProps {
  onBack: () => void;
}

function trophyForRank(rank: number): 'goldTrophy' | 'silverTrophy' | 'bronzeTrophy' | null {
  if (rank === 1) return 'goldTrophy';
  if (rank === 2) return 'silverTrophy';
  if (rank === 3) return 'bronzeTrophy';
  return null;
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const src = !failed && url ? url : '/logo_no_face.png';
  return (
    <img
      src={src}
      alt={name}
      draggable={false}
      onError={() => setFailed(true)}
      style={{
        width: 26,
        height: 26,
        objectFit: 'contain',
        imageRendering: 'pixelated',
        display: 'block',
        flexShrink: 0,
        border: '1px solid rgba(255, 213, 198, 0.35)',
        background: 'rgba(0, 0, 0, 0.4)',
      }}
    />
  );
}

function BoardRow({ entry, striped }: { entry: LeaderboardEntry; striped: boolean }) {
  const trophy = trophyForRank(entry.rank);
  const username = entry.username;
  const nameSize = username.length > 22 ? 1 : 2;
  return (
    <HStack
      alignment="center middle"
      gap="small"
      width="100%"
      paddingX="small"
      paddingY="xsmall"
      style={{
        backgroundColor: striped ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.16)',
        boxShadow: entry.isMe ? 'inset 0 0 0 2px #FFC857' : undefined,
        minHeight: 40,
      }}
    >
      <PixelText size={2} color="#ffffff">
        {`${entry.rank}.`}
      </PixelText>
      <Avatar url={entry.avatarUrl} name={username} />
      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        <PixelText size={nameSize} color={entry.isMe ? palette.gold : '#ffffff'}>
          {`U/${username.toUpperCase()}`}
        </PixelText>
      </div>
      <PixelText size={2} color="#ffffff">
        {`${Math.round(entry.score)}`}
      </PixelText>
      {trophy ? <PixelIcon asset={trophy} size={20} /> : <Spacer width={20} />}
    </HStack>
  );
}

export function LeaderboardScreen({ onBack }: LeaderboardScreenProps) {
  const [board, setBoard] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    gameApi
      .leaderboard()
      .then((data) => {
        if (!alive) return;
        setBoard(data);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'COULD NOT LOAD LEADERBOARD');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const meOutsideTop = board?.me && !board.entries.some((e) => e.isMe) ? board.me : null;

  return (
    <Screen gap="small" padding="small">
      <HStack alignment="center middle" gap="small" width="100%">
        <PixelButton appearance="ghost" size="sm" onPress={onBack}>
          Back
        </PixelButton>
        <Spacer />
        <PixelImage asset="logoNoText" width={28} height={28} alt="" />
      </HStack>

      <PixelPanel tone="darker" padding="none" fullWidth maxWidth={460} style={{ margin: '0 auto' }}>
        <VStack
          gap="none"
          alignment="center middle"
          width="100%"
          paddingX="small"
          paddingY="small"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.35)',
            borderBottom: '2px solid rgba(255, 213, 198, 0.22)',
          }}
        >
          <PixelText size={3} color="#ffffff">
            TOP 10 LEADERBOARD
          </PixelText>
        </VStack>

        {loading ? (
          <VStack gap="small" alignment="center middle" padding="large" width="100%">
            <img
              src="/popcorntime.gif"
              alt=""
              width={84}
              height={84}
              style={{ imageRendering: 'pixelated', display: 'block' }}
            />
            <PixelText size={2} color="#ffffff">
              LOADING LEADERBOARD...
            </PixelText>
          </VStack>
        ) : null}

        {!loading && error ? (
          <VStack gap="small" alignment="center middle" padding="large" width="100%">
            <PixelParagraph text={error} size={1} color={palette.danger} align="center" />
            <PixelButton appearance="media" size="sm" onPress={refresh}>
              Retry
            </PixelButton>
          </VStack>
        ) : null}

        {!loading && !error && board ? (
          <VStack gap="none" width="100%">
            {board.entries.length === 0 ? (
              <VStack gap="small" alignment="center middle" padding="large" width="100%">
                <PixelText size={2} color={palette.cream}>
                  NO SCORES YET!
                </PixelText>
                <PixelText size={1} color={palette.creamDim}>
                  BE THE FIRST TO POP SOME CORN!
                </PixelText>
              </VStack>
            ) : (
              board.entries.map((entry, index) => (
                <BoardRow
                  key={`${entry.rank}-${entry.username}`}
                  entry={entry}
                  striped={index % 2 === 0}
                />
              ))
            )}
          </VStack>
        ) : null}
      </PixelPanel>

      {!loading && meOutsideTop ? (
        <div
          style={{
            width: '100%',
            maxWidth: 460,
            margin: '0 auto',
            border: '2px dashed #FFC857',
            boxShadow: '0 4px 0 rgba(0,0,0,0.65)',
            background: 'rgba(0,0,0,0.42)',
          }}
        >
          <BoardRow entry={meOutsideTop} striped={false} />
        </div>
      ) : null}

      {board && !loading ? (
        <HStack justify="center" width="100%">
          <PixelText size={1} color={palette.creamDim}>
            {`${board.totalPlayers} PLAYERS ON THE BOARD`}
          </PixelText>
        </HStack>
      ) : null}

      <Spacer />

      <HStack gap="small" wrap alignment="center middle" justify="center" width="100%">
        <PixelButton appearance="media" size="sm" onPress={onBack}>
          Back Home
        </PixelButton>
        <PixelButton appearance="primary" size="sm" icon="mcg" onPress={refresh}>
          Refresh Leaderboard
        </PixelButton>
      </HStack>
    </Screen>
  );
}
