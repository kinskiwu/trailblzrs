export default {
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/__tests__/**/*.{test,integration}.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/__tests__/setup.ts'], // Run setup script after environment setup
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': 'babel-jest', // Use Babel to transform TS, TSX, JS and JSX files
  },
  moduleNameMapper: {
    '^nanoid$': '<rootDir>/node_modules/nanoid/index.cjs', // jsdom resolves nanoid's browser ESM build, which Jest cannot load
    '^supercluster$': '<rootDir>/node_modules/supercluster/dist/supercluster.js', // Jest cannot load supercluster's ESM-only entry
    '\\.(css|less)$': 'identity-obj-proxy', // Mock CSS imports
    '\\.svg$': '<rootDir>/__mocks__/svgStub.ts', // Mock image imports
  },
};
