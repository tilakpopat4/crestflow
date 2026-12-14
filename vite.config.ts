import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

/**
 * Resolves the public Cloudflare Turnstile site key for browser builds.
 * Prefers explicit Vite/CI env vars and falls back to the public vars entry in wrangler.jsonc.
 */
function resolvePublicTurnstileSiteKey(mode: string): string {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const fromEnv = (process.env.VITE_TURNSTILE_SITE_KEY || env.VITE_TURNSTILE_SITE_KEY || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const wranglerPath = path.resolve(__dirname, 'wrangler.jsonc');
    const raw = fs.readFileSync(wranglerPath, 'utf8');
    const match = raw.match(/"VITE_TURNSTILE_SITE_KEY"\s*:\s*"([^"]+)"/);
    return match?.[1]?.trim() || '';
  } catch {
    return '';
  }
}

export default defineConfig(({mode}) => {
  const turnstileSiteKey = resolvePublicTurnstileSiteKey(mode);
  return {
    envPrefix: ['VITE_', 'GEMINI_'],
    define: {
      'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify(turnstileSiteKey),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      target: 'esnext',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('recharts')) {
                return 'vendor-charts';
              }
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('motion')) {
                return 'vendor-motion';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('@google/genai')) {
                return 'vendor-ai';
              }
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-core';
              }
            }
          },
        },
      },
    },
  };
});
