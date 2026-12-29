import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CoverScreen } from './screens/CoverScreen';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CoverScreen />
  </StrictMode>
);
