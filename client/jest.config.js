export default {
  testEnvironment: 'jsdom',
  fakeTimers: {
    enableGlobally: true,
    advanceTimers: true,
    doNotFake: ['queueMicrotask', 'nextTick'],
  },
  testMatch: ['<rootDir>/__tests__/**/*.{test,integration}.{ts,tsx}'],
  setupFiles: ['<rootDir>/__tests__/setupScheduler.ts'],
  setupFilesAfterEnv: ['<rootDir>/__tests__/setup.ts'], // Run setup script after environment setup
  transform: {
    '^.+\\.(ts|tsx|js|jsx|mjs)$': 'babel-jest', // Use Babel to transform TS, TSX, JS, JSX and MJS files
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(react-router|@remix-run|cookie-es)/)',
  ], // react-router 8 and its dependencies ship ESM only, so Babel must transform them
  moduleNameMapper: {
    '^nanoid$': '<rootDir>/node_modules/nanoid/index.cjs', // jsdom resolves nanoid's browser ESM build, which Jest cannot load
    '^supercluster$':
      '<rootDir>/node_modules/supercluster/dist/supercluster.js', // Jest cannot load supercluster's ESM-only entry
    '^(\\.{1,2}/.*)\\.js$': ['$1.js', '$1'], // The server's TypeScript imports its own files as .js
    '\\.(css|less)$': 'identity-obj-proxy', // Mock CSS imports
    '\\.(svg|png|webp)$': '<rootDir>/__mocks__/svgStub.ts', // Mock image imports
  },
};
