import { Suspense } from 'react';
import { Navbar } from '@/components/Navbar';
import { requireOnboardedUser } from '@/lib/student';
import { ProfileForm } from './ProfileForm';

async function ProfileContent() {
  const { profile } = await requireOnboardedUser();

  return (
    <>
      <Navbar userName={profile.name} />
      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Student Profile
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Update your academic details anytime.
            </p>
          </div>
          <ProfileForm profile={profile} />
        </div>
      </main>
    </>
  );
}

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            Loading profile...
          </div>
        }
      >
        <ProfileContent />
      </Suspense>
    </div>
  );
}
