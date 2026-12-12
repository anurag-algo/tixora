import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    fileParallelism: false,
    passWithNoTests: true,
    include: ['tests/**/*.test.ts'],
    env: {
      JWT_ACCESS_SECRET: 'tixora-test-jwt-access-secret-minimum-32-characters',
      JWT_ISSUER: 'tixora-api-test',
      JWT_AUDIENCE: 'tixora-client-test',
      LOGIN_RATE_LIMIT_MAX: '100',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: 'coverage',
    },
  },
});
