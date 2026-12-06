import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // The largest chunk is CodeMirror, which is lazy-loaded only when a workspace opens.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Keep the large static problem bank and vendor code out of the app chunk
        // so app-only changes don't invalidate their browser cache.
        manualChunks(id) {
          // The code editor is only needed in a workspace; keep it in its own lazily loaded chunk.
          if (/node_modules\/(@codemirror|@lezer|@uiw|crelt|style-mod|w3c-keyname)\//.test(id)) {
            return 'codemirror';
          }
          // Sign-in/sync SDK: only downloaded when accounts are configured.
          if (/node_modules\/(@supabase|isows|ws)\//.test(id)) return 'supabase';
          if (id.includes('node_modules')) return 'vendor';
          if (id.includes('/src/data/')) return 'problems';
          return undefined;
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    css: false
  }
});
