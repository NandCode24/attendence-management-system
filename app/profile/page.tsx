import { Suspense } from 'react';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { getPublicDivisionBatchMap } from '@/lib/admin-data';
import { sql } from '@/lib/db';
import { requireOnboardedUser } from '@/lib/student';
import { ProfileForm } from './ProfileForm';

async function ProfileContent() {
  const { user, profile } = await requireOnboardedUser();
  const [rows, divisionBatchMap] = await Promise.all([
    sql`
      SELECT id FROM semesters
      WHERE user_id = ${user.id} AND is_active = true
      LIMIT 1
    `,
    getPublicDivisionBatchMap(),
  ]);

  return (
    <AppShell userName={profile.name}>
      <div className="mx-auto max-w-2xl">
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              Student Profile
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Update your academic details or start a new semester.
            </p>
          </div>
          <ProfileForm
            profile={profile}
            hasActiveSchedule={rows.length > 0}
            divisionBatchMap={divisionBatchMap}
          />
        </div>
      </div>
    </AppShell>
  );
}

export default function ProfilePage() {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<CreativeLoader fullScreen label="Loading profile..." />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
