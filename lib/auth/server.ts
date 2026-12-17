import { createNeonAuth } from '@neon/auth/next/server';

const THREE_MONTHS_IN_SECONDS = 60 * 60 * 24 * 90; // 90 days (7,776,000s)

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
    sessionDataTtl: THREE_MONTHS_IN_SECONDS,
  },
});
