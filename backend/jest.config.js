/**
 * Jest runs in ESM mode via `node --experimental-vm-modules`.
 * The `transform: {}` setting disables Babel transforms so native ESM is preserved.
 */
export default {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  transform: {},
  testTimeout: 120000,
  clearMocks: true,
  verbose: true,
};
