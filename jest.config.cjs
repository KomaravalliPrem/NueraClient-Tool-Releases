module.exports = {
  projects: [
    {
      displayName: 'react',
      testEnvironment: 'jsdom',
      setupFilesAfterEnv: ['<rootDir>/src/setupTests.js'],
      testMatch: ['<rootDir>/src/**/*.test.js', '<rootDir>/src/**/*.test.jsx'],
      moduleNameMapper: {
        '\\.(css|scss)$': 'identity-obj-proxy',
        '\\.(png|jpg|jpeg|gif|svg|ico)$': '<rootDir>/src/__mocks__/fileMock.js',
      },
      transform: {
        '^.+\\.(js|jsx)$': 'babel-jest',
      },
      moduleFileExtensions: ['js', 'jsx', 'json'],
      testPathIgnorePatterns: ['/node_modules/', '/dist/', '/out/', '/electron/'],
      transformIgnorePatterns: [
        '/node_modules/(?!(mqtt|mqtt-packet|punycode|uuid)/)',
      ],
      collectCoverageFrom: [
        'src/**/*.{js,jsx}',
        '!src/__tests__/**',
        '!src/__mocks__/**',
        '!**/node_modules/**',
        '!**/dist/**',
      ],
    },
    {
      displayName: 'electron',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/electron/__tests__/**/*.test.js'],
      testPathIgnorePatterns: [
        '/node_modules/',
        '/dist/',
        '/out/',
        'MQTT_Service.test.js',
        'Serial_Service.test.js',
        'StoreMigrations.test.js',
      ],
      transform: {
        '^.+\\.js$': 'babel-jest',
      },
      moduleFileExtensions: ['js'],
      transformIgnorePatterns: [
        '/node_modules/(?!(mqtt|mqtt-packet|punycode|uuid)/)',
      ],
      collectCoverageFrom: [
        'electron/**/*.js',
        '!electron/__tests__/**',
        '!**/node_modules/**',
        '!**/dist/**',
      ],
    },
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/__tests__/',
    '/__mocks__/',
    '.test.js$',
  ],
};
