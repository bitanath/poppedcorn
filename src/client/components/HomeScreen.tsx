import type { Profile } from '../../shared/api';
import { levelForXp, xpIntoLevel } from '../../shared/api';
import {
  HStack,
  PixelBar,
  PixelButton,
  PixelImage,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  Spacer,
  VStack,
  palette,
} from '../ui';

interface HomeScreenProps {
  username: string | null;
  loggedIn: boolean;
  profile: Profile;
  busy: boolean;
  onPlay: () => void;
  onLeaderboard: () => void;
  onLogin: () => void;
}

const XP_PER_LEVEL = 150;

function StatCell({ value, label }: { value: string; label: string }) {
  return (
    <VStack gap="none" alignment="center middle" minWidth={52} style={{ flex: '1 1 52px' }}>
      <PixelText size={2} color={palette.gold}>
        {value}
      </PixelText>
      <PixelText size={1} color={palette.creamDim}>
        {label}
      </PixelText>
    </VStack>
  );
}

export function HomeScreen(props: HomeScreenProps) {
  const { username, loggedIn, profile, busy, onPlay, onLeaderboard, onLogin } = props;
  const level = levelForXp(profile.xp);
  const progress = Math.min(100, Math.round((xpIntoLevel(profile.xp) / XP_PER_LEVEL) * 100));

  return (
    <Screen gap="medium">
      <HStack alignment="center middle" gap="small" width="100%">
        <HStack alignment="center middle" gap="small" grow style={{ minWidth: 0 }}>
          <PixelImage asset="logoNoText" width={44} height={44} alt="" />
          <VStack gap="none" alignment="start" style={{ minWidth: 0 }}>
            <PixelText size={2} color={palette.gold}>
              POPPED CORN
            </PixelText>
            <PixelText size={1} color={palette.creamDim}>
              {loggedIn ? `HIYO U/${(username ?? 'PLAYER').toUpperCase()}!` : 'PLAYING AS GUEST'}
            </PixelText>
          </VStack>
        </HStack>
        {!loggedIn ? (
          <PixelButton appearance="ghost" size="sm" onPress={onLogin}>
            Sign In
          </PixelButton>
        ) : null}
      </HStack>

      {loggedIn ? (
        <PixelPanel tone="dark" padding="medium">
          <VStack gap="small" width="100%">
            <HStack gap="small" wrap alignment="center middle" width="100%">
              <StatCell value={`LV ${level}`} label="LEVEL" />
              <StatCell value={`${profile.powerups.hint}`} label="HINTS" />
              <StatCell value={`${profile.powerups.time}`} label="TIME" />
              <StatCell value={`${profile.solved}`} label="SOLVED" />
            </HStack>
            <PixelBar value={progress} color="gold" height={10} />
            <HStack width="100%" justify="flex-end">
              <PixelText size={1} color={palette.creamDim}>
                {`${xpIntoLevel(profile.xp)} / ${XP_PER_LEVEL} XP TO NEXT LEVEL`}
              </PixelText>
            </HStack>
          </VStack>
        </PixelPanel>
      ) : (
        <PixelPanel tone="light" padding="small">
          <PixelParagraph
            text="SIGN IN TO SAVE YOUR SCORE, POWERUPS AND CLIMB THE LEADERBOARD."
            size={1}
            color={palette.creamDim}
          />
        </PixelPanel>
      )}

      <VStack gap="small" alignment="center middle" width="100%" maxWidth={320} style={{ margin: '0 auto' }}>
        <PixelButton
          appearance="primary"
          size="lg"
          icon="popcorn"
          fullWidth
          onPress={onPlay}
          disabled={busy}
        >
          Play Game
        </PixelButton>
        <PixelButton
          appearance="media"
          size="md"
          icon="goldTrophy"
          fullWidth
          onPress={onLeaderboard}
        >
          View Leaderboard
        </PixelButton>
      </VStack>

      <Spacer />
      <HStack justify="center" gap="small" alignment="center middle" width="100%">
        <PixelText size={1} color="rgba(255,213,198,0.5)">
          R/POPPEDCORN
        </PixelText>
        <PixelText size={1} color="rgba(255,213,198,0.5)">
          -
        </PixelText>
        <PixelText size={1} color="rgba(255,213,198,0.5)">
          1004 MOVIES
        </PixelText>
      </HStack>
    </Screen>
  );
}
