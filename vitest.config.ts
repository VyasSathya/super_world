import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['**/__tests__/**/*.test.{ts,tsx}', '**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/e2e/**',
      '**/client/**',
      '**/references/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        'tests/',
        '**/*.test.{ts,tsx}',
        '**/__tests__/**',
        '**/dist/**',
        '**/build/**',
        '**/types.ts',
        '**/index.ts',
        '**/*.config.{js,ts}',
        '**/scripts/**',
        '**/client/**',
      ],
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,
    },
  },
  resolve: {
    alias: {
      '@super-world/shared': path.resolve(__dirname, './packages/shared/src'),
      '@super-world/world-engine': path.resolve(__dirname, './packages/world-engine/src'),
      '@super-world/agent-brain': path.resolve(__dirname, './packages/agent-brain/src'),
      '@super-world/llm': path.resolve(__dirname, './packages/llm/src'),
    },
  },
});
