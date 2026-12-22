import { useSyncExternalStore } from "react";

// The map shows its place sheet at the bottom, where the achievement toast
// also sits. The map reports the height of the open sheet here, and the toast
// stays above it.
let offset = 0;
const listeners = new Set<() => void>();

export function setToastOffset(height: number) {
  if (height === offset) return;
  offset = height;
  for (const listener of listeners) listener();
}

export function toastOffset(): number {
  return offset;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useToastOffset(): number {
  return useSyncExternalStore(subscribe, toastOffset);
}
