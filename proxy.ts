import { auth } from '@/lib/auth/server';

export default auth.middleware({
  loginUrl: '/auth/sign-in',
  publicRoutes: [
    '/',
    '/admin',
    '/api/cron/reminders',
    '/auth/sign-in',
    '/auth/sign-up',
    '/auth/callback',
  ],
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
