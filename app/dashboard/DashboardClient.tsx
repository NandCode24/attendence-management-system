'use client';

import Link from 'next/link';
import { useTransition } from 'react';
import type { AttendanceSummary, ComponentAttendanceStat } from '@/lib/attendance';
import type { SemesterRecord } from '@/lib/schedule-data';
import { resetSemesterAction } from '@/app/schedule/actions';

function getColorClasses(alertLevel: 'safe' | 'warning' | 'critical') {
  if (alertLevel === 'critical') {
    return {
      bar: 'bg-red-500',
      stroke: '#ef4444',
      badge:
        'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
      text: 'text-red-600 dark:text-red-400',
    };
  }
  if (alertLevel === 'warning') {
    return {
      bar: 'bg-amber-500',
      stroke: '#f59e0b',
      badge:
        'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      text: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    bar: 'bg-emerald-500',
    stroke: '#10b981',
    badge:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    text: 'text-emerald-600 dark:text-emerald-400',
  };
}

function getRecoveryHint(attended: number, conducted: number): string {
  if (conducted === 0) return 'No classes conducted yet';
  const pct = (attended / conducted) * 100;
  if (pct < 75) {
    const needed = Math.ceil((0.75 * conducted - attended) / 0.25);
    return `Attend next ${needed} class${needed === 1 ? '' : 'es'} to reach 75%`;
  }
  const canMiss = Math.floor((attended - 0.75 * conducted) / 0.75);
  if (canMiss <= 0) return 'On the edge — attend the next class to stay >= 75%';
  return `Safe — you can miss ${canMiss} class${canMiss === 1 ? '' : 'es'} and stay >= 75%`;
}

export function DashboardClient({
  semester,
  summary,
}: {
  semester: SemesterRecord;
  summary: AttendanceSummary;
}) {
  const [isPending, startTransition] = useTransition();

  const overallAlert: 'safe' | 'warning' | 'critical' =
    summary.overallConducted === 0
      ? 'safe'
      : summary.overallPercentage < 75
        ? 'critical'
        : summary.overallPercentage < 80
          ? 'warning'
          : 'safe';

  const overallColors = getColorClasses(overallAlert);

  // SVG Donut metrics
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (summary.overallPercentage / 100) * circumference;

  // Group componentStats by subjectId so subjects with both Lecture & Lab appear together cleanly
  const groupedBySubject = new Map<
    string,
    { subjectName: string; items: ComponentAttendanceStat[] }
  >();
  for (const item of summary.componentStats) {
    const existing = groupedBySubject.get(item.subjectId) ?? {
      subjectName: item.subjectName,
      items: [],
    };
    existing.items.push(item);
    groupedBySubject.set(item.subjectId, existing);
  }

  function handleResetSemester() {
    if (
      !window.confirm(
        'Start a new semester? This will reset your current schedule so you can create a new one.'
      )
    ) {
      return;
    }
    startTransition(async () => {
      await resetSemesterAction();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Semester Analytics
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {semester.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Tracking since {semester.start_date} · 75% minimum compulsory
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/schedule"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            View Schedule
          </Link>
          <button
            type="button"
            onClick={handleResetSemester}
            disabled={isPending}
            className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            {isPending ? 'Resetting...' : 'New Semester (Reset)'}
          </button>
        </div>
      </div>

      {/* Top Row: Overall Donut + Notifications */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Overall Attendance Donut Card */}
        <div className="flex items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
            <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-slate-200 dark:text-zinc-800"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke={overallColors.stroke}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute text-xl font-bold text-slate-900 dark:text-zinc-100">
              {summary.overallPercentage}%
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Overall Attendance
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
              {summary.overallAttended} / {summary.overallConducted}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
              {getRecoveryHint(
                summary.overallAttended,
                summary.overallConducted
              )}
            </p>
          </div>
        </div>

        {/* Notifications Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Attendance Alerts (75% Compulsory)
          </h2>
          {summary.notifications.length === 0 ? (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              All your lectures and labs are at 80% or above. Keep it up!
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {summary.notifications.map((n) => {
                const isCritical = n.alertLevel === 'critical';
                return (
                  <li
                    key={n.key}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${
                      isCritical
                        ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200'
                        : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                    }`}
                  >
                    <span>
                      <strong>
                        {n.subjectName} (
                        {n.sessionType === 'lab' ? 'Lab' : 'Lecture'})
                      </strong>{' '}
                      is at <strong>{n.percentage}%</strong> ({n.attended}/
                      {n.conducted})
                    </span>
                    <span className="text-xs font-semibold">
                      {isCritical
                        ? 'Critical (<75%)'
                        : 'Warning (75%–79%)'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Bar Chart Graph */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Subject-wise Attendance Graph (Lectures &amp; Labs Separate)
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Dashed line marks the 75% mandatory threshold.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-zinc-400">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> ≥80%
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> 75–79%
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> &lt;75%
            </span>
          </div>
        </div>

        <div className="relative flex flex-col gap-4 pt-2">
          {summary.componentStats.map((item) => {
            const colors = getColorClasses(item.alertLevel);
            return (
              <div key={item.key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-medium text-slate-800 dark:text-zinc-200">
                    {item.subjectName}{' '}
                    <span className="text-slate-500 dark:text-zinc-400">
                      ({item.sessionType === 'lab' ? 'Lab' : 'Lecture'})
                    </span>
                  </span>
                  <span className={`font-semibold ${colors.text}`}>
                    {item.percentage}% ({item.attended}/{item.conducted})
                  </span>
                </div>
                <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all ${colors.bar}`}
                    style={{ width: `${Math.min(100, item.percentage)}%` }}
                  />
                  {/* 75% threshold marker */}
                  <div
                    title="75% Minimum"
                    className="absolute inset-y-0 border-l-2 border-dashed border-slate-700/70 dark:border-zinc-200/70"
                    style={{ left: '75%' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subject-wise Detailed Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from(groupedBySubject.entries()).map(([subjectId, group]) => (
          <div
            key={subjectId}
            className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
              {group.subjectName}
            </h3>

            <div className="flex flex-col gap-3">
              {group.items.map((comp) => {
                const colors = getColorClasses(comp.alertLevel);
                return (
                  <div
                    key={comp.key}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                        {comp.sessionType === 'lab'
                          ? 'Lab Sessions'
                          : 'Theory Lectures'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors.badge}`}
                      >
                        {comp.percentage}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                      Attended {comp.attended} of {comp.conducted} conducted
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {getRecoveryHint(comp.attended, comp.conducted)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
