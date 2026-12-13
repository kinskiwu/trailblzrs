// react-router 8 reads import.meta.hot, which Jest's CommonJS runtime rejects as a syntax error
const emptyImportMeta = ({ types: t }) => ({
  visitor: { MetaProperty: (path) => path.replaceWith(t.objectExpression([])) },
});

module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }], // Compile modern JavaScript for current Node.js version
    ['@babel/preset-react', { runtime: 'automatic' }], // Enable React JSX transformation
    '@babel/preset-typescript', // Strip TypeScript types
  ],
  overrides: [{ include: /node_modules\/react-router\//, plugins: [emptyImportMeta] }],
};
