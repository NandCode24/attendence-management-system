import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { LandingExperience } from '@/components/LandingExperience';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { getAttendanceData } from '@/lib/attendance';
import { getActiveSchedule } from '@/lib/schedule-data';
import { getSessionAndProfile } from '@/lib/student';
import { getTodayISTDateISO } from '@/lib/time-slots';
import { TodayAttendanceClient } from './TodayAttendanceClient';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function HomeContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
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

  const params = await searchParams;
  const requestedDate =
    typeof params?.date === 'string' ? params.date.trim() : '';
  const todayISO = getTodayISTDateISO();

  let selectedDateISO = todayISO;
  if (DATE_RE.test(requestedDate) && semester.start_date <= todayISO) {
    if (requestedDate < semester.start_date) {
      selectedDateISO = semester.start_date;
    } else if (requestedDate > todayISO) {
      selectedDateISO = todayISO;
    } else {
      selectedDateISO = requestedDate;
    }
  }

  const summary = await getAttendanceData(
    semester,
    subjects,
    slots,
    todayISO,
    examPeriods,
    selectedDateISO
  );

  return (
    <AppShell userName={profile.name}>
      <TodayAttendanceClient
        semester={semester}
        todayISO={todayISO}
        initialSelectedDateISO={selectedDateISO}
        subjects={subjects}
        extraLectures={summary.extraLectures}
        allSlots={slots}
        examPeriods={examPeriods}
        initialRecordsByDate={summary.allRecordsByDate}
        initialHolidayDates={summary.holidayDates}
        notifications={summary.notifications}
      />
    </AppShell>
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<CreativeLoader fullScreen label="Loading today's schedule..." />}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
