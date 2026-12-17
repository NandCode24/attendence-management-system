import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getAttendanceData, getDayOfWeekFromISO } from '@/lib/attendance';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getSessionAndProfile } from '@/lib/student';
import { TodayAttendanceClient } from './TodayAttendanceClient';

function getTodayDateISO(): string {
  // Server-side today in YYYY-MM-DD (using local system time)
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function HomeContent() {
  const { user, profile } = await getSessionAndProfile();

  if (!user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-zinc-950">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white">
            AM
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            AttendTrack
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
            Track your daily college lectures and labs, stay above the 75%
            attendance requirement, and visualize your semester progress.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/auth/sign-in"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Sign in
            </Link>
            <Link
              href="/auth/sign-up"
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Create account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  const { semester, subjects, slots } = await getActiveSchedule(user.id);

  if (!semester) {
    return (
      <>
        <Navbar userName={profile.name} />
        <main className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
              Set up your college timetable
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Add your subjects, working days, timings, and lunch break to start
              marking daily attendance.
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
  const dayOfWeek = getDayOfWeekFromISO(todayISO);
  const todaySlots = slots.filter((s) => s.day_of_week === dayOfWeek);
  const summary = await getAttendanceData(semester, subjects, slots, todayISO);

  return (
    <>
      <Navbar userName={profile.name} />
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <TodayAttendanceClient
          semester={semester}
          todayISO={todayISO}
          dayOfWeek={dayOfWeek}
          todaySlots={todaySlots}
          initialRecordsMap={summary.todayRecordsMap}
          initialIsHoliday={summary.isTodayHoliday}
          notifications={summary.notifications}
        />
      </main>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            Loading...
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </div>
  );
}
