import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.tsx'],
    css: false,
    // jsdom + user-event is slow on a loaded machine; the 5 s default flakes there.
    testTimeout: 20_000,
  },
});
