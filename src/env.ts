import { z } from "zod";

const envSchema = z.object({
  EXPO_PUBLIC_CLIENT_ID: z.string(),
  EXPO_PUBLIC_GOOGLE_API_KEY: z.string(),
  // A release build sends the session tokens to this address. A dev build can
  // also call a local server on plain http.
  EXPO_PUBLIC_API: z.url({ protocol: __DEV__ ? /^https?$/ : /^https$/ }),
  // Any value is valid, so a typo keeps the assistant off instead of stopping
  // the app at launch.
  EXPO_PUBLIC_ASSISTANT_ENABLED: z.string().optional(),
});

// Expo writes an EXPO_PUBLIC_ value into a release bundle only where the code
// reads it as process.env.NAME. A release bundle gets an empty process.env
// object, so parse(process.env) would stop the app at launch.
export const env = envSchema.parse({
  EXPO_PUBLIC_CLIENT_ID: process.env.EXPO_PUBLIC_CLIENT_ID,
  EXPO_PUBLIC_GOOGLE_API_KEY: process.env.EXPO_PUBLIC_GOOGLE_API_KEY,
  EXPO_PUBLIC_API: process.env.EXPO_PUBLIC_API,
  EXPO_PUBLIC_ASSISTANT_ENABLED: process.env.EXPO_PUBLIC_ASSISTANT_ENABLED,
});