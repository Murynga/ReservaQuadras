import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    fileParallelism: false,
    setupFiles: ['./tests/setup.js'],
    include: ['**/*.{test,spec}.js'],
    exclude: ['node_modules', 'dist', 'prisma'],
    clearMocks: true,
    coverage: {
        provider: 'v8',
        include: ['src/**/*.js'],
        exclude: ['src/server.js'],
    },
  },
});