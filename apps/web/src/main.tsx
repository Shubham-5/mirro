import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { openEarlySocket } from './features/Board/session/earlySocket';
import './styles.css';
import { getToken, takeTokenFromAddress } from './utils/token';

takeTokenFromAddress();
if (getToken()) openEarlySocket();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
