import Link from 'next/link';
import { Suspense } from 'react';
import { Navbar } from '@/components/Navbar';
import { getAttendanceData } from '@/lib/attendance';
import { getActiveSchedule } from '@/lib/schedule-data';
import { requireOnboardedUser } from '@/lib/student';
import { DashboardClient } from './DashboardClient';

function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function DashboardContent() {
  const { user, profile } = await requireOnboardedUser();
  const { semester, subjects, slots } = await getActiveSchedule(user.id);

  if (!semester) {
    return (
      <>
        <Navbar userName={profile.name} />
        <main className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
              No active timetable yet
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Create your college schedule first to see attendance analytics and
              graphs.
            </p>
            <Link
              href="/schedule"
              className="mt-6 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Create Schedule →
            </Link>
          </div>
        </main>
      </>
    );
  }

  const todayISO = getTodayDateISO();
  const summary = await getAttendanceData(semester, subjects, slots, todayISO);

  return (
    <>
      <Navbar userName={profile.name} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <DashboardClient semester={semester} summary={summary} />
      </main>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            Loading dashboard...
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </div>
  );
}
