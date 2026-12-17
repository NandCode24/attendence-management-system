import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { getAttendanceData, getDayOfWeekFromISO } from '@/lib/attendance';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getSessionAndProfile } from '@/lib/student';
import { TodayAttendanceClient } from './TodayAttendanceClient';

function getTodayDateISO(): string {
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
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="glass-card w-full max-w-lg rounded-3xl p-8 text-center">
          <span className="btn-corporate inline-flex h-12 w-12 items-center justify-center rounded-2xl text-base font-bold shadow-md">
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
              className="btn-corporate rounded-xl px-6 py-2.5 text-sm font-semibold shadow-sm transition"
            >
              Sign in
            </Link>
            <Link
              href="/auth/sign-up"
              className="rounded-xl border border-slate-300/80 bg-white/75 px-6 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/75 dark:text-zinc-200"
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
      <AppShell userName={profile.name}>
        <div className="mx-auto max-w-2xl py-8 text-center">
          <div className="glass-card rounded-3xl p-8">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
              Set up your college timetable
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Add your subjects, working days, timings, and lunch break to start
              marking daily attendance.
            </p>
            <Link
              href="/schedule"
              className="btn-corporate mt-6 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold shadow-sm transition"
            >
              Create Schedule →
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const todayISO = getTodayDateISO();
  const dayOfWeek = getDayOfWeekFromISO(todayISO);
  const todaySlots = slots.filter((s) => s.day_of_week === dayOfWeek);
  const summary = await getAttendanceData(semester, subjects, slots, todayISO);

  return (
    <AppShell userName={profile.name}>
      <TodayAttendanceClient
        semester={semester}
        todayISO={todayISO}
        dayOfWeek={dayOfWeek}
        todaySlots={todaySlots}
        initialRecordsMap={summary.todayRecordsMap}
        initialIsHoliday={summary.isTodayHoliday}
        defaultHolidayName={summary.defaultHolidayName}
        notifications={summary.notifications}
      />
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<CreativeLoader fullScreen label="Loading today's schedule..." />}>
        <HomeContent />
      </Suspense>
    </div>
  );
}
