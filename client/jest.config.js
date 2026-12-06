export default {
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/__tests__/**/*.{test,integration}.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/__tests__/setup.ts'], // Run setup script after environment setup
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': 'babel-jest', // Use Babel to transform TS, TSX, JS and JSX files
  },
  moduleNameMapper: {
    '\\.(css|less)$': 'identity-obj-proxy', // Mock CSS imports
  },
};
