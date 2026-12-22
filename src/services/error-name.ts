// The logs get the error class only. A storage error does not hold the
// token today, but its message is free text from the platform.
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}
