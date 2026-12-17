'use client';

import Link from 'next/link';
import type { AttendanceSummary, ComponentAttendanceStat } from '@/lib/attendance';
import type { SemesterRecord } from '@/lib/schedule-data';

function getColorClasses(
  alertLevel: 'safe' | 'warning' | 'critical',
  conducted: number
) {
  if (conducted === 0) {
    return {
      bar: 'bg-slate-400',
      stroke: '#94a3b8',
      badge:
        'bg-slate-200/80 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
      text: 'text-slate-600 dark:text-zinc-400',
    };
  }
  if (alertLevel === 'critical') {
    return {
      bar: 'bg-gradient-to-r from-[#DC2626] to-[#F87171]',
      stroke: '#DC2626',
      badge: 'badge-absent',
      text: 'text-[#DC2626] dark:text-[#F87171]',
    };
  }
  if (alertLevel === 'warning') {
    return {
      bar: 'bg-gradient-to-r from-[#D97706] to-[#FBBF24]',
      stroke: '#D97706',
      badge: 'badge-warning',
      text: 'text-[#D97706] dark:text-[#FBBF24]',
    };
  }
  return {
    bar: 'bg-gradient-to-r from-[#059669] to-[#34D399]',
    stroke: '#059669',
    badge: 'badge-present',
    text: 'text-[#059669] dark:text-[#34D399]',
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
  if (canMiss <= 0) return 'On the edge — attend next class';
  return `Can miss ${canMiss} class${canMiss === 1 ? '' : 'es'} (>=75%)`;
}

function PieChart({
  percentage,
  strokeColor,
  size = 96,
  lightText = false,
}: {
  percentage: number;
  strokeColor: string;
  size?: number;
  lightText?: boolean;
}) {
  const radius = size === 96 ? 38 : 50;
  const strokeWidth = 11;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        className="-rotate-90"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={lightText ? 'rgba(255,255,255,0.28)' : 'currentColor'}
          strokeWidth={strokeWidth}
          className={lightText ? '' : 'text-slate-200 dark:text-zinc-800'}
        />
        {clamped > 0 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={lightText ? '#ffffff' : strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>
      <span
        className={`absolute font-bold ${
          lightText ? 'text-white' : 'text-slate-900 dark:text-zinc-100'
        } ${size === 96 ? 'text-sm' : 'text-xl'}`}
      >
        {percentage}%
      </span>
    </div>
  );
}

export function DashboardClient({
  semester,
  summary,
}: {
  semester: SemesterRecord;
  summary: AttendanceSummary;
}) {
  const overallAlert: 'safe' | 'warning' | 'critical' =
    summary.overallConducted === 0
      ? 'safe'
      : summary.overallPercentage < 75
        ? 'critical'
        : summary.overallPercentage < 80
          ? 'warning'
          : 'safe';

  const overallColors = getColorClasses(
    overallAlert,
    summary.overallConducted
  );

  // Group componentStats by subjectId so subjects with both Lecture & Lab appear together in 1 card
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

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#2563EB] dark:text-[#60EFFF]">
            Semester Analytics
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {semester.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Tracking since {semester.start_date} · 75% minimum compulsory
          </p>
        </div>

        <Link
          href="/schedule"
          className="btn-corporate rounded-xl px-4 py-2 text-sm font-semibold shadow-sm transition"
        >
          View Schedule
        </Link>
      </div>

      {/* Top Row: Oceanic Flow Hero Donut + Glass Notifications */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Overall Attendance Oceanic Flow Hero Card */}
        <div className="hero-oceanic flex items-center gap-5 rounded-2xl p-6 shadow-lg">
          <PieChart
            percentage={summary.overallPercentage}
            strokeColor={overallColors.stroke}
            size={124}
            lightText
          />

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/85">
              Overall Attendance
            </p>
            <p className="mt-1 text-2xl font-bold text-white">
              {summary.overallAttended} / {summary.overallConducted}
            </p>
            <p className="mt-1 text-xs text-white/90">
              {getRecoveryHint(
                summary.overallAttended,
                summary.overallConducted
              )}
            </p>
          </div>
        </div>

        {/* Notifications Card */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Attendance Alerts (75% Compulsory)
          </h2>
          {summary.notifications.length === 0 ? (
            <div className="badge-present mt-4 rounded-xl p-4 text-sm font-medium shadow-xs">
              {summary.overallConducted === 0
                ? 'No classes conducted yet. Attendance alerts will appear once classes begin.'
                : 'All your lectures and labs are at 80% or above. Keep it up!'}
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {summary.notifications.map((n) => {
                const isCritical = n.alertLevel === 'critical';
                return (
                  <li
                    key={n.key}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm shadow-xs ${
                      isCritical ? 'badge-absent' : 'badge-warning'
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
                    <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-semibold">
                      {isCritical ? 'Critical (<75%)' : 'Warning (75%–79%)'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Subject-wise Pie Chart Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from(groupedBySubject.entries()).map(([subjectId, group]) => (
          <div
            key={subjectId}
            className="glass-card flex flex-col gap-4 rounded-2xl p-5"
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
              {group.subjectName}
            </h3>

            <div
              className={`grid gap-4 ${
                group.items.length > 1
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1'
              }`}
            >
              {group.items.map((comp) => {
                const colors = getColorClasses(comp.alertLevel, comp.conducted);
                return (
                  <div
                    key={comp.key}
                    className="flex items-center gap-4 rounded-xl border border-white/60 bg-white/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <PieChart
                      percentage={comp.percentage}
                      strokeColor={colors.stroke}
                      size={96}
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors.badge}`}
                      >
                        {comp.sessionType === 'lab' ? 'Lab' : 'Lecture'}
                      </span>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {comp.attended} / {comp.conducted}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                        {getRecoveryHint(comp.attended, comp.conducted)}
                      </p>
                    </div>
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
