/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: 'test/.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.spec.json' }],
    // @nestjs/jwt and @nestjs/passport are ESM-only: compile them to CJS for Jest
    '^.+\\.js$': ['ts-jest', { tsconfig: { allowJs: true }, isolatedModules: true }],
  },
  transformIgnorePatterns: ['/node_modules/(?!.*@nestjs[+/](jwt|passport)[@/])'],
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@petlanka/types$': '<rootDir>/../../packages/types/src/index.ts',
  },
};
