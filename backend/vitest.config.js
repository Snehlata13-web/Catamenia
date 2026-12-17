import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setupEnv.js'],
    // Each file starts its own in-memory DynamoDB (tests/setupEnv.js); run files one at a time to keep memory low.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
