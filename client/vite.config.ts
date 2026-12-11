import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // Must match CLIENT_ORIGIN on the server for CORS with credentials.
    port: 5173,
    strictPort: true,
  },
});
