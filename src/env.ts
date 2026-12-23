import { z } from "zod";

const envSchema = z.object({
  EXPO_PUBLIC_CLIENT_ID: z.string(),
  EXPO_PUBLIC_GOOGLE_API_KEY: z.string(),
  // A release build sends the session tokens to this address. A dev build can
  // also call a local server on plain http.
  EXPO_PUBLIC_API: z.url({ protocol: __DEV__ ? /^https?$/ : /^https$/ }),
});

export const env = envSchema.parse(process.env);