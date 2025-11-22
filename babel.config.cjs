module.exports = {
  env: {
    test: {
      presets: [
        ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
        '@babel/preset-react',
      ],
      plugins: [
        ['@babel/plugin-transform-modules-commonjs', { allowTopLevelThis: true }],
      ],
    },
  },
};
