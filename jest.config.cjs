module.exports = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|scss)$': 'identity-obj-proxy',
    '\\.(png|jpg|jpeg|gif|svg|ico)$': '<rootDir>/src/__mocks__/fileMock.js',
  },
  transform: {
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    'electron/**/*.js',
    '!src/__tests__/**',
    '!src/__mocks__/**',
    '!electron/__tests__/**',
    '!electron/**/*.test.js',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/out/**',
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/__tests__/',
    '/__mocks__/',
    '.test.js$',
  ],
  testMatch: [
    '**/__tests__/**/*.test.js',
  ],
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/electron/__tests__/**/*.test.js'],
      moduleFileExtensions: ['js'],
      transform: {
        '^.+\\.js$': 'babel-jest',
      },
    },
  ],
  moduleFileExtensions: ['js', 'jsx', 'json'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/out/'],
  transformIgnorePatterns: [
    '/node_modules/(?!(mqtt|mqtt-packet|punycode|uuid)/)',
  ],
};
