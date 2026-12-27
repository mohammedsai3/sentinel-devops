import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/aymen/**/*.test.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
    reporters: ['default', 'json'],
    outputFile: {
      json: '../rapport-qa/vitest-results.json',
    },
    coverage: {
      provider: 'v8',
      include: ['tests/aymen/helpers.js', 'server/database.js'],
      exclude: [],
      all: true,
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: '../rapport-qa/coverage',
    },
  },
});
