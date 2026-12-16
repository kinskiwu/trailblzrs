// react-router 8 reads import.meta.hot, which Jest's CommonJS runtime rejects as a syntax error
const emptyImportMeta = ({ types: t }) => ({
  visitor: { MetaProperty: (path) => path.replaceWith(t.objectExpression([])) },
});

module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }], // Compile modern JavaScript for current Node.js version
    '@babel/preset-typescript', // Strip TypeScript types
  ],
  overrides: [
    // Babel 8 parses every file as JSX once preset-react is on, so `<T>` generics in .ts files fail
    {
      test: /\.[jt]sx$/,
      presets: [['@babel/preset-react', { runtime: 'automatic' }]],
    },
    { include: /node_modules\/react-router\//, plugins: [emptyImportMeta] },
  ],
};
