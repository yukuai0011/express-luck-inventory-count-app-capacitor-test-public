import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HeroUIProvider } from '@heroui/react';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/globals.css';
import { registerSW } from './lib/pwa';

const basename = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element not found');

createRoot(rootEl).render(
  <StrictMode>
    <HeroUIProvider>
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
    </HeroUIProvider>
  </StrictMode>
);

registerSW();
