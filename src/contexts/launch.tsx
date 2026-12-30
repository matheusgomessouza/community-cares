import { createContext } from "react";

interface LaunchContextProps {
  markReady: () => void;
}

// The launch screen stays until the first route knows where to go. A screen
// outside the provider (a test, a deep link) gets a no-op, and the launch
// screen then leaves at its 2 s limit.
const LaunchContext = createContext<LaunchContextProps>({ markReady: () => undefined });

export default LaunchContext;
