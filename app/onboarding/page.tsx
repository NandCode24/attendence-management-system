import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { CreativeLoader } from '@/components/Loader';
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
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-card w-full max-w-lg rounded-3xl p-6 sm:p-8">
        <Suspense fallback={<CreativeLoader label="Preparing onboarding..." />}>
          <OnboardingContent />
        </Suspense>
      </div>
    </main>
  );
}
