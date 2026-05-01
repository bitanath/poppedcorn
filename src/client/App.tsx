import { useState } from 'react';
import { Cover } from './pages/cover';
import { Leaderboard } from './pages/leaderboard';

export type Page = 'cover' | 'leaderboard';

export default function App() {
  const [page, setPage] = useState<Page>('cover');

  switch (page) {
    case 'cover':
      return <Cover setPage={setPage} />;
    case 'leaderboard':
      return <Leaderboard setPage={setPage} />;
    default:
      return <Cover setPage={setPage} />;
  }
}
