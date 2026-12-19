import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './styles/liquid-glass.css';
import { registerServiceWorker } from './lib/pwa';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found.');

// Before the first paint: the shared Profiles section is black from the start (no theme tint flash),
// and the screen stays plain black until the data has loaded.
if (!window.location.hash.startsWith('#/profile')) document.documentElement.dataset.section = 'hub';
document.documentElement.dataset.booting = 'true';

// Phase 9: installable app + offline app shell (production builds only).
registerServiceWorker();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
