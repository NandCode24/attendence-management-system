import Link from 'next/link';
import { Suspense } from 'react';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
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
  const { semester, subjects, slots, examPeriods } = await getActiveSchedule(
    user.id
  );

  if (!semester) {
    return (
      <AppShell userName={profile.name}>
        <div className="mx-auto max-w-2xl py-8 text-center">
          <div className="glass-card rounded-3xl p-8">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
              No active timetable yet
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Create your college schedule first to see attendance analytics and
              graphs.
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
  const summary = await getAttendanceData(
    semester,
    subjects,
    slots,
    todayISO,
    examPeriods
  );

  return (
    <AppShell userName={profile.name}>
      <DashboardClient semester={semester} summary={summary} />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<CreativeLoader fullScreen label="Loading analytics..." />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
