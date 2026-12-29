import "@testing-library/jest-dom";
import { setUpTests } from "react-native-reanimated";

setUpTests();

jest.mock("expo-font", () => ({
  loadAsync: jest.fn(),
}));
