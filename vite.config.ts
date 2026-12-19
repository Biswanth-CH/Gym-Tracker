import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { buildVersion, precacheList, serviceWorkerSource } from './pwa/serviceWorker';

/** Public files that are not part of the JS bundle but belong to the installable app shell. */
const STATIC_SHELL_FILES = ['./manifest.webmanifest', './favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

/**
 * Phase 9 PWA: emits dist/sw.js with the exact list of built files (hashed names) and a version
 * derived from them, so every new build is a new service-worker version and the app can offer
 * "Update available". No extra dependency.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'gymtrack-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle);
      const precache = precacheList(built, STATIC_SHELL_FILES);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(buildVersion(precache), precache) });
    },
  };
}

// `base: './'` makes every asset URL relative, so the build works when
// served from a GitHub Pages repository subpath (e.g. /my-repo/).
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorkerPlugin()],
  build: {
    rollupOptions: {
      output: {
        // Separate, independently cached vendor chunks (keeps each under Vite's 500 kB warning).
        // The exercise library (data only) is its own chunk too: an app update doesn't re-download it.
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return 'supabase';
          if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) return 'icons';
          if (/[\\/]src[\\/]constants[\\/]exerciseLibrary\.ts$/.test(id)) return 'exercise-library';
          return undefined;
        },
      },
    },
  },
});
