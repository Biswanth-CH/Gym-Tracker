import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { startAuth, storedUser } from './auth/authStore';
import './styles/fonts.css';
import './index.css';
import './styles/liquid-glass.css';
import './styles/shell.css';
import './styles/forms.css';
import './styles/calm.css';
import './styles/things.css';
import './styles/videos.css';
import { registerServiceWorker } from './lib/pwa';
import { SUPABASE_CONFIG } from './lib/supabaseConfig';
import { SignedInApp } from './pages';
import { relockInBackground } from './services/tabLocks';
import { whenIdle } from './utils/whenIdle';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found.');

// Before the first paint: the shared Profiles section is black from the start (no theme tint flash),
// and the screen stays plain black until the data has loaded.
if (!window.location.hash.startsWith('#/profile')) document.documentElement.dataset.section = 'hub';
document.documentElement.dataset.booting = 'true';

relockInBackground();

// Phase 9: installable app + offline app shell (production builds only).
registerServiceWorker();

// Before the first render, so no answer about who is signed in comes too early to be heard.
if (SUPABASE_CONFIG.ok) {
  startAuth();
  // Still signed in: get the app together with the connection. Otherwise the sign-in form goes first.
  if (storedUser()) void SignedInApp.preload();
  else whenIdle(() => void SignedInApp.preload());
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
