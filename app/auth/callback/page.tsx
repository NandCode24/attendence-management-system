import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getSessionAndProfile } from '@/lib/student';

async function AuthCallbackHandler() {
  const { user, profile } = await getSessionAndProfile();

  if (!user) {
    redirect('/auth/sign-in');
  }

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  redirect('/');
  return null;
}

export default function AuthCallbackPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-zinc-950">
      <Suspense
        fallback={
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Completing sign in...
          </p>
        }
      >
        <AuthCallbackHandler />
      </Suspense>
    </main>
  );
}
