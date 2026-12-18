import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true, // describe/test/expect without imports, so test files stay CommonJS
    setupFiles: ['./tests/env.js'],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000, // first run downloads the MongoDB binary
  },
});
