module.exports = {
  rootDir: '..',
  testMatch: ['**/test/integration/**/*.spec.ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  moduleNameMapper: {
    '^@nsbm/shared$': '<rootDir>/../shared/src/index.ts',
  },
  testEnvironment: 'node',
  testTimeout: 30000,
};
