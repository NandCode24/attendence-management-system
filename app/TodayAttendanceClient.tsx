'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import type { ComponentAttendanceStat } from '@/lib/attendance';
import type { ScheduleSlotRecord, SemesterRecord } from '@/lib/schedule-data';
import { formatTime12h, getDayName } from '@/lib/time-slots';
import {
  saveBatchAttendanceAction,
  toggleHolidayAction,
} from './attendance/actions';

export function TodayAttendanceClient({
  semester,
  todayISO,
  dayOfWeek,
  todaySlots,
  initialRecordsMap,
  initialIsHoliday,
  defaultHolidayName,
  notifications,
}: {
  semester: SemesterRecord;
  todayISO: string;
  dayOfWeek: number;
  todaySlots: ScheduleSlotRecord[];
  initialRecordsMap: Record<string, 'present' | 'absent'>;
  initialIsHoliday: boolean;
  defaultHolidayName?: string | null;
  notifications: ComponentAttendanceStat[];
}) {
  const [recordsMap, setRecordsMap] =
    useState<Record<string, 'present' | 'absent'>>(initialRecordsMap);
  const [isHoliday, setIsHoliday] = useState(initialIsHoliday);
  const [syncState, setSyncState] = useState<
    'idle' | 'pending' | 'saving' | 'saved'
  >('idle');
  const [isHolidayPending, startHolidayTransition] = useTransition();

  const pendingUpdatesRef = useRef<Map<string, boolean>>(new Map());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function flushPendingAttendance() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const entries = Array.from(pendingUpdatesRef.current.entries());
    if (entries.length === 0) return;

    pendingUpdatesRef.current.clear();
    setSyncState('saving');

    await saveBatchAttendanceAction(
      semester.id,
      todayISO,
      entries.map(([slotId, attended]) => ({ slotId, attended }))
    );

    if (pendingUpdatesRef.current.size === 0) {
      setSyncState('saved');
    }
  }

  useEffect(() => {
    const pendingMap = pendingUpdatesRef.current;
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (pendingMap.size > 0) {
        const entries = Array.from(pendingMap.entries());
        pendingMap.clear();
        void saveBatchAttendanceAction(
          semester.id,
          todayISO,
          entries.map(([slotId, attended]) => ({ slotId, attended }))
        );
      }
    };
  }, [semester.id, todayISO]);

  const isOffDay = dayOfWeek > semester.working_days;
  const todayKeys = new Set(
    todaySlots.map((s) => `${s.subject_id}-${s.session_type}`)
  );

  const totalPresentToday = todaySlots.filter(
    (s) => recordsMap[s.id] === 'present'
  ).length;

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

    pendingUpdatesRef.current.set(slotId, checked);
    setSyncState('pending');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void flushPendingAttendance();
    }, 1500);
  }

  function handleToggleHoliday(checked: boolean) {
    setIsHoliday(checked);
    startHolidayTransition(async () => {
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
      {/* Hero Oceanic Flow Summary Card */}
      <div className="hero-oceanic flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6 shadow-lg">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/85">
            {semester.name} · {getDayName(dayOfWeek)}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {formattedDate}
          </h1>
          {!isOffDay && !isHoliday && (
            <p className="mt-1 text-sm text-white/90">
              Total Present Today:{' '}
              <strong>
                {totalPresentToday} / {todaySlots.length}
              </strong>
            </p>
          )}
        </div>
        <Link
          href="/dashboard"
          className="rounded-xl bg-white/20 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/30"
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
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm shadow-sm ${
                  isCritical ? 'badge-absent' : 'badge-warning'
                }`}
              >
                <div>
                  <span className="font-bold">
                    {isCritical
                      ? 'Low Attendance Alert (<75%): '
                      : 'Attendance Warning (75%–79%): '}
                  </span>
                  <span>
                    {item.subjectName} (
                    {item.sessionType === 'lab' ? 'Lab' : 'Lecture'}) is at{' '}
                    <strong>{item.percentage}%</strong> ({item.attended}/
                    {item.conducted}).{' '}
                    {hasTodayClass
                      ? 'You have this class today — make sure to attend!'
                      : '75% is compulsory.'}
                  </span>
                </div>
                {hasTodayClass && (
                  <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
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
        <div className="glass-card rounded-2xl p-10 text-center">
          <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">
            Have some rest today!
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            {getDayName(dayOfWeek)} is an off-day in your{' '}
            {semester.working_days}-day weekly schedule.
          </p>
        </div>
      ) : (
        <>
          {isHoliday && (
            <div className="glass-card rounded-xl border-l-4 border-l-[#2563EB] px-4 py-3 text-sm text-slate-800 dark:text-zinc-200">
              {defaultHolidayName ? (
                <>
                  Today is a default holiday (
                  <strong>{defaultHolidayName}</strong>). No attendance will be
                  counted for today&apos;s classes.
                </>
              ) : (
                <>
                  Today is marked as a <strong>Holiday</strong>. No attendance
                  will be counted for today&apos;s classes.
                </>
              )}
            </div>
          )}

          {/* Sync Status Bar */}
          {todaySlots.length > 0 && !isHoliday && (
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400">
              <span>
                Check all classes you attended — changes save automatically.
              </span>
              <div className="flex items-center gap-2">
                {syncState === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void flushPendingAttendance()}
                    className="btn-corporate rounded-lg px-2.5 py-1 font-medium shadow-xs"
                  >
                    Save now
                  </button>
                )}
                {syncState === 'saving' && (
                  <span className="flex items-center gap-1.5 font-medium text-[#2563EB] dark:text-[#60EFFF]">
                    <ButtonSpinner /> Saving...
                  </span>
                )}
                {syncState === 'saved' && (
                  <span className="badge-present rounded-full px-2.5 py-0.5 font-semibold">
                    Saved
                  </span>
                )}
              </div>
            </div>
          )}

          {todaySlots.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <p className="text-base font-medium text-slate-800 dark:text-zinc-200">
                No classes scheduled for {getDayName(dayOfWeek)}.
              </p>
              <Link
                href="/schedule"
                className="mt-3 inline-block text-sm font-semibold text-[#2563EB] hover:underline dark:text-[#60EFFF]"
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
                    className={`glass-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 transition select-none ${
                      isHoliday
                        ? 'cursor-not-allowed opacity-60'
                        : isPresent
                          ? 'ring-2 ring-[#059669]/60'
                          : 'hover:ring-2 hover:ring-[#2563EB]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <input
                        type="checkbox"
                        disabled={isHoliday}
                        checked={isPresent}
                        onChange={(e) =>
                          handleCheckSlot(slot.id, e.target.checked)
                        }
                        className="h-5 w-5 shrink-0 rounded accent-[#059669]"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                            {slot.subject_name}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              slot.session_type === 'lab'
                                ? 'btn-corporate'
                                : 'hero-oceanic'
                            }`}
                          >
                            {slot.session_type === 'lab'
                              ? 'Lab (2 hrs)'
                              : 'Lecture'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                          {formatTime12h(slot.start_time)} –{' '}
                          {formatTime12h(slot.end_time)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        isHoliday
                          ? 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                          : isPresent
                            ? 'badge-present shadow-xs'
                            : 'badge-warning shadow-xs'
                      }`}
                    >
                      {isHoliday
                        ? 'Holiday'
                        : isPresent
                          ? 'Present'
                          : 'Pending'}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {/* Holiday Toggle at Bottom */}
          {!defaultHolidayName && (
            <div className="glass-card mt-2 flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Today is a Holiday?
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Check this if college is closed today — attendance won&apos;t
                  be counted for any subject.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isHolidayPending && <ButtonSpinner />}
                <input
                  type="checkbox"
                  checked={isHoliday}
                  disabled={isHolidayPending}
                  onChange={(e) => handleToggleHoliday(e.target.checked)}
                  aria-label="Today is a holiday"
                  className="h-5 w-5 rounded accent-[#2563EB]"
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
