import { Suspense } from 'react';
import { Navbar } from '@/components/Navbar';
import { getActiveSchedule } from '@/lib/schedule-data';
import { requireOnboardedUser } from '@/lib/student';
import { ScheduleBuilder } from './ScheduleBuilder';

async function ScheduleContent() {
  const { user, profile } = await requireOnboardedUser();
  const { semester, subjects, dayConfigs, slots } = await getActiveSchedule(
    user.id
  );

  return (
    <>
      <Navbar userName={profile.name} />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <ScheduleBuilder
          existingSemester={semester}
          existingSubjects={subjects}
          existingDayConfigs={dayConfigs}
          existingSlots={slots}
        />
      </main>
    </>
  );
}

export default function SchedulePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            Loading schedule...
          </div>
        }
      >
        <ScheduleContent />
      </Suspense>
    </div>
  );
}
