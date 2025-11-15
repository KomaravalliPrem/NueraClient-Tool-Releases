module.exports = {
  rules: {
    'no-unused-vars': ['error', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_|^e$|^err$|^error$'
    }],
    'no-empty': ['error', { allowEmptyCatch: true }],
    'no-control-regex': 'off'
  }
};
