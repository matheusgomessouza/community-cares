/* eslint-env node */
// eslint-disable-next-line no-undef
module.exports = {
  preset: "jest-expo",
  // Worklets 0.13 loads its native part in Jest unless the resolver picks the web build.
  resolver: "react-native-reanimated/jest/resolver",
  globalSetup: "./jest.global-setup.js",
  setupFilesAfterEnv: ["./setupTests.ts"],
  // Metro reads the paths of tsconfig.json. Jest needs the same aliases.
  moduleNameMapper: {
    "^@(components|services|contexts|hooks|interfaces|theme|i18n|constants)/(.*)$": "<rootDir>/src/$1/$2",
    // The "react-native" entry of lucide is an .mjs bundle that babel-jest skips.
    "^lucide-react-native$": "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
    "^lucide-react-native/icons/(.*)$": "<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js",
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
