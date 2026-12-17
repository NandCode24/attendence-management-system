'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { ComponentAttendanceStat } from '@/lib/attendance';
import type { ScheduleSlotRecord, SemesterRecord } from '@/lib/schedule-data';
import { formatTime12h, getDayName } from '@/lib/time-slots';
import { toggleAttendanceAction, toggleHolidayAction } from './attendance/actions';

export function TodayAttendanceClient({
  semester,
  todayISO,
  dayOfWeek,
  todaySlots,
  initialRecordsMap,
  initialIsHoliday,
  notifications,
}: {
  semester: SemesterRecord;
  todayISO: string;
  dayOfWeek: number;
  todaySlots: ScheduleSlotRecord[];
  initialRecordsMap: Record<string, 'present' | 'absent'>;
  initialIsHoliday: boolean;
  notifications: ComponentAttendanceStat[];
}) {
  const [recordsMap, setRecordsMap] =
    useState<Record<string, 'present' | 'absent'>>(initialRecordsMap);
  const [isHoliday, setIsHoliday] = useState(initialIsHoliday);
  const [isPending, startTransition] = useTransition();

  const isOffDay = dayOfWeek > semester.working_days;
  const todayKeys = new Set(
    todaySlots.map((s) => `${s.subject_id}-${s.session_type}`)
  );

  function handleCheckSlot(slotId: string, checked: boolean) {
    setRecordsMap((prev) => {
      const next = { ...prev };
      if (checked) {
        next[slotId] = 'present';
      } else {
        delete next[slotId];
      }
      return next;
    });

    startTransition(async () => {
      await toggleAttendanceAction(semester.id, slotId, todayISO, checked);
    });
  }

  function handleToggleHoliday(checked: boolean) {
    setIsHoliday(checked);
    startTransition(async () => {
      await toggleHolidayAction(semester.id, todayISO, checked);
    });
  }

  const formattedDate = new Date(`${todayISO}T00:00:00`).toLocaleDateString(
    'en-US',
    {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            {semester.name} · {getDayName(dayOfWeek)}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {formattedDate}
          </h1>
        </div>
        <Link
          href="/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          View Analytics →
        </Link>
      </div>

      {/* Attendance Notifications (75% mandatory, warn at 76-79%) */}
      {notifications.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {notifications.map((item) => {
            const hasTodayClass = todayKeys.has(item.key);
            const isCritical = item.alertLevel === 'critical';

            return (
              <div
                key={item.key}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
                  isCritical
                    ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                <div>
                  <span className="font-semibold">
                    {isCritical ? 'Low Attendance Alert (<75%): ' : 'Attendance Warning (75%–79%): '}
                  </span>
                  <span>
                    {item.subjectName} ({item.sessionType === 'lab' ? 'Lab' : 'Lecture'}) is at{' '}
                    <strong>{item.percentage}%</strong> ({item.attended}/{item.conducted}).{' '}
                    {hasTodayClass
                      ? 'You have this class today — make sure to attend!'
                      : '75% is compulsory.'}
                  </span>
                </div>
                {hasTodayClass && (
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-900 dark:bg-zinc-900 dark:text-zinc-100">
                    Scheduled Today
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Off-day vs Working day */}
      {isOffDay ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-3xl">☕</p>
          <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-zinc-100">
            Have some rest today!
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            {getDayName(dayOfWeek)} is an off-day in your {semester.working_days}-day
            weekly schedule.
          </p>
        </div>
      ) : (
        <>
          {isHoliday && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              Today is marked as a <strong>Holiday</strong>. No attendance will be
              counted for today&apos;s classes.
            </div>
          )}

          {todaySlots.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-base font-medium text-slate-800 dark:text-zinc-200">
                No classes scheduled for {getDayName(dayOfWeek)}.
              </p>
              <Link
                href="/schedule"
                className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Edit your timetable
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {todaySlots.map((slot) => {
                const isPresent = recordsMap[slot.id] === 'present';
                return (
                  <label
                    key={slot.id}
                    className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                      isHoliday
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-60 dark:border-zinc-800 dark:bg-zinc-900/50'
                        : isPresent
                          ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-700'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <input
                        type="checkbox"
                        disabled={isHoliday || isPending}
                        checked={isPresent}
                        onChange={(e) =>
                          handleCheckSlot(slot.id, e.target.checked)
                        }
                        className="h-5 w-5 rounded accent-emerald-600"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                            {slot.subject_name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              slot.session_type === 'lab'
                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            }`}
                          >
                            {slot.session_type === 'lab' ? 'Lab (2 hrs)' : 'Lecture'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                          {formatTime12h(slot.start_time)} –{' '}
                          {formatTime12h(slot.end_time)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold ${
                        isHoliday
                          ? 'text-slate-400'
                          : isPresent
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {isHoliday
                        ? 'Holiday'
                        : isPresent
                          ? 'Present'
                          : 'Unchecked (Absent if missed)'}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {/* Holiday Toggle at Bottom */}
          <div className="mt-2 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Today is a Holiday?
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Check this if college is closed today — attendance won&apos;t be
                counted for any subject.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isHoliday}
              disabled={isPending}
              onChange={(e) => handleToggleHoliday(e.target.checked)}
              aria-label="Today is a holiday"
              className="h-5 w-5 rounded accent-indigo-600"
            />
          </div>
        </>
      )}
    </div>
  );
}
