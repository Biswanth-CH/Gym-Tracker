import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { registerServiceWorker } from './lib/pwa';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found.');

// Phase 9: installable app + offline app shell (production builds only).
registerServiceWorker();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
