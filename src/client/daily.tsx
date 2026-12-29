import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DailyClueScreen } from './screens/DailyClueScreen';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DailyClueScreen />
  </StrictMode>
);
