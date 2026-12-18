import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { LandingExperience } from '@/components/LandingExperience';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { getAttendanceData, getDayOfWeekFromISO } from '@/lib/attendance';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getSessionAndProfile } from '@/lib/student';
import { getTodayISTDateISO } from '@/lib/time-slots';
import { TodayAttendanceClient } from './TodayAttendanceClient';

async function HomeContent() {
  const { user, profile } = await getSessionAndProfile();

  if (!user) {
    return <LandingExperience />;
  }

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  const { semester, subjects, slots, examPeriods } = await getActiveSchedule(
    user.id
  );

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

  const todayISO = getTodayISTDateISO();
  const dayOfWeek = getDayOfWeekFromISO(todayISO);
  const todaySlots = slots.filter((s) => s.day_of_week === dayOfWeek);
  const summary = await getAttendanceData(
    semester,
    subjects,
    slots,
    todayISO,
    examPeriods
  );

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
        activeExamLabel={summary.activeExamLabel}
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
