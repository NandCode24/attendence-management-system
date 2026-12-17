import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getSessionAndProfile } from '@/lib/student';
import { OnboardingForm } from './OnboardingForm';

async function OnboardingContent() {
  const { user, profile } = await getSessionAndProfile();

  if (!user) {
    redirect('/auth/sign-in');
  }
  if (profile?.onboarding_completed) {
    redirect('/');
  }

  return (
    <OnboardingForm
      userName={user.name || user.email.split('@')[0] || 'Student'}
    />
  );
}

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-zinc-950">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <Suspense
          fallback={
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Loading onboarding...
            </p>
          }
        >
          <OnboardingContent />
        </Suspense>
      </div>
    </main>
  );
}
