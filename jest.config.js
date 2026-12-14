/* eslint-env node */
// eslint-disable-next-line no-undef
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["./setupTests.ts"],
  // Metro reads the paths of tsconfig.json. Jest needs the same aliases.
  moduleNameMapper: {
    "^@(components|services|contexts|hooks|interfaces)/(.*)$": "<rootDir>/src/$1/$2",
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)",
  ],
  collectCoverage: true,
  collectCoverageFrom: [
    "**/*.{js,jsx,tsx}",
    "!**/coverage/**",
    "!**/node_modules/**",
    "!**/.expo/**",
    "!**/babel.config.js",
    "!**/metro.config.js",
    "!**/jest.setup.js",
  ],
};
