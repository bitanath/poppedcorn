import { useCallback, useEffect, useRef, useState } from 'react';
import { context, getShareData, showLoginPrompt } from '@devvit/web/client';
import type {
  InitResponse,
  PowerupCounts,
  Profile,
  RoundData,
  SubmitResponse,
} from '../shared/api';
import { gameApi } from './api';
import { GameScreen } from './components/GameScreen';
import { HomeScreen } from './components/HomeScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { ResultScreen } from './components/ResultScreen';
import {
  PixelButton,
  PixelImage,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  VStack,
  palette,
} from './ui';

type View = 'home' | 'play' | 'result' | 'leaderboard';

const MAX_SKIPS_BEFORE_HOME = 5;

interface DeepLinkInfo {
  hash: string;
  dailyDate: string | null;
}

function readDeepLink(): DeepLinkInfo | null {
  // 1. Devvit deep-link share data (if present) → open exact movie directly.
  try {
    const raw = getShareData();
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const hash = parsed.dailyMovieHash ?? parsed.movieHash;
      if (typeof hash === 'string' && hash.length > 0) return { hash, dailyDate: null };
    }
  } catch {
    // ignore malformed share data
  }
  // 2. Dedicated daily custom posts carry their exact movie in postData forever.
  try {
    const postData = context.postData as Record<string, unknown> | undefined;
    if (
      postData &&
      postData.dailyPost === true &&
      typeof postData.dailyMovieHash === 'string' &&
      postData.dailyMovieHash
    ) {
      const dailyDate =
        typeof postData.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(postData.dailyDate)
          ? postData.dailyDate
          : null;
      return { hash: postData.dailyMovieHash, dailyDate };
    }
  } catch {
    // ignore
  }
  return null;
}

export function App() {
  const [deepLink] = useState<DeepLinkInfo | null>(readDeepLink);
  const [init, setInit] = useState<InitResponse | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pendingMovieHash, setPendingMovieHash] = useState<string | null>(
    deepLink?.hash ?? null
  );
  const [pendingDailyDate, setPendingDailyDate] = useState<string | null>(
    deepLink?.dailyDate ?? null
  );
  const autoStartRef = useRef<boolean>(deepLink !== null);
  const [view, setView] = useState<View>('home');
  const [round, setRound] = useState<RoundData | null>(null);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipCountRef = useRef(0);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const loadInit = useCallback(() => {
    setFatal(null);
    gameApi
      .init()
      .then((data) => {
        setInit(data);
        setProfile(data.profile);
      })
      .catch((err: unknown) => {
        setFatal(err instanceof Error ? err.message : 'FAILED TO LOAD GAME');
      });
  }, []);

  useEffect(() => {
    loadInit();
  }, [loadInit]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const startRound = useCallback(
    async (movieHash?: string, dailyDate?: string | null) => {
      if (busy) return;
      setBusy(true);
      try {
        const data = await gameApi.startRound(movieHash, dailyDate ?? undefined);
        setRound(data);
        setResult(null);
        setPendingMovieHash(null);
        setPendingDailyDate(null);
        setView('play');
      } catch (err: unknown) {
        notify(err instanceof Error ? err.message : 'COULD NOT START A ROUND');
      } finally {
        setBusy(false);
      }
    },
    [busy, notify]
  );

  useEffect(() => {
    if (!init || !profile) return;
    if (!autoStartRef.current || !pendingMovieHash) return;
    autoStartRef.current = false;
    void startRound(pendingMovieHash, pendingDailyDate);
  }, [init, profile, pendingMovieHash, pendingDailyDate, startRound]);

  const handleFinish = useCallback((res: SubmitResponse) => {
    setResult(res);
    setProfile(res.profile);
    setView('result');
  }, []);

  const handlePowerups = useCallback((counts: PowerupCounts) => {
    setProfile((prev) => (prev ? { ...prev, powerups: counts } : prev));
  }, []);

  const handleSkip = useCallback(() => {
    skipCountRef.current += 1;
    if (skipCountRef.current >= MAX_SKIPS_BEFORE_HOME) {
      skipCountRef.current = 0;
      setRound(null);
      setResult(null);
      setView('home');
      return;
    }
    void startRound(undefined);
  }, [startRound]);

  const handleLogin = useCallback(() => {
    showLoginPrompt();
  }, []);

  if (fatal) {
    return (
      <Screen gap="medium" padding="large">
        <VStack gap="medium" alignment="center middle" grow justify="center" width="100%">
          <PixelImage asset="logoNoText" width={80} height={80} alt="" />
          <PixelParagraph text={fatal} size={2} color={palette.danger} align="center" />
          <PixelButton appearance="primary" size="sm" onPress={loadInit}>
            Try Again
          </PixelButton>
        </VStack>
      </Screen>
    );
  }

  if (!init || !profile) {
    return (
      <Screen gap="medium" padding="large">
        <VStack gap="small" alignment="center" grow justify="center" width="100%">
          <PixelImage asset="popcorn" width={96} height={96} alt="" />
          <PixelText size={2} color={palette.cream}>
            POPPING CORN...
          </PixelText>
        </VStack>
      </Screen>
    );
  }

  const loggedIn = init.loggedIn;

  return (
    <div style={{ position: 'relative', minHeight: '100dvh' }}>
      {view === 'home' ? (
        <HomeScreen
          username={init.username}
          loggedIn={loggedIn}
          profile={profile}
          busy={busy}
          onPlay={() => {
            skipCountRef.current = 0;
            void startRound(undefined);
          }}
          onLeaderboard={() => setView('leaderboard')}
          onLogin={handleLogin}
        />
      ) : null}

      {view === 'play' && round ? (
        <GameScreen
          key={round.roundId}
          initialRound={round}
          loggedIn={loggedIn}
          onFinish={handleFinish}
          onSkip={handleSkip}
          onPowerups={handlePowerups}
          onHome={() => {
            skipCountRef.current = 0;
            setView('home');
          }}
          onLeaderboard={() => setView('leaderboard')}
          onLogin={handleLogin}
        />
      ) : null}

      {view === 'result' && result ? (
        <ResultScreen
          result={result}
          loggedIn={loggedIn}
          onNext={() => {
            skipCountRef.current = 0;
            void startRound(undefined);
          }}
          onLeaderboard={() => setView('leaderboard')}
          onLogin={handleLogin}
        />
      ) : null}

      {view === 'leaderboard' ? (
        <LeaderboardScreen onBack={() => setView('home')} />
      ) : null}

      {toast ? (
        <div
          className="pc-toast"
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(18px + env(safe-area-inset-bottom))',
            transform: 'translateX(-50%)',
            zIndex: 50,
            width: 'min(80vw, 560px)',
          }}
        >
          <PixelPanel tone="darker" padding="small" fullWidth>
            <PixelParagraph
              text={toast}
              size={1}
              color={palette.cream}
              align="center"
              maxChars={999}
            />
          </PixelPanel>
        </div>
      ) : null}
    </div>
  );
}
