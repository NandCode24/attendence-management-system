'use client';

import { ExtraLectureForm } from './ExtraLectureForm';
import { removeExtraLecture } from './attendance/extras';
import type { SubjectRecord } from '@/lib/schedule-data';
import { slotsOnDate, type ExtraLecture } from '@/lib/extra-lectures';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import { PushNotificationToggle } from '@/components/PushNotificationToggle';
import type { ComponentAttendanceStat } from '@/lib/attendance';
import type {
  ExamPeriodRecord,
  ScheduleSlotRecord,
  SemesterRecord,
} from '@/lib/schedule-data';
import { formatTime12h, getDayName } from '@/lib/time-slots';
import {
  saveBatchAttendanceAction,
  toggleHolidayAction,
} from './attendance/actions';

const DEFAULT_HOLIDAY_NAMES: Record<string, string> = {
  '2026-12-25': 'Christmas Day',
};

function getDayOfWeekFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const jsDay = dt.getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function shiftISODate(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function TodayAttendanceClient({
  semester,
  todayISO,
  initialSelectedDateISO,
  allSlots,
  extraLectures,
  subjects,
  examPeriods,
  initialRecordsByDate,
  initialHolidayDates,
  notifications,
}: {
  semester: SemesterRecord;
  todayISO: string;
  initialSelectedDateISO: string;
  allSlots: ScheduleSlotRecord[];
  extraLectures: ExtraLecture[];
  subjects: SubjectRecord[];
  examPeriods: ExamPeriodRecord[];
  initialRecordsByDate: Record<string, Record<string, 'present' | 'absent'>>;
  initialHolidayDates: string[];
  notifications: ComponentAttendanceStat[];
}) {
  const [selectedDateISO, setSelectedDateISO] = useState(
    initialSelectedDateISO
  );
  const [recordsByDate, setRecordsByDate] = useState(initialRecordsByDate);
  const [holidayDates, setHolidayDates] = useState(
    () => new Set(initialHolidayDates)
  );
  const [isHolidayPending, startHolidayTransition] = useTransition();

  const isPastDate = selectedDateISO < todayISO;
  const canGoPrev = selectedDateISO > semester.start_date;
  const canGoNext = selectedDateISO < todayISO;

  const dayOfWeek = useMemo(
    () => getDayOfWeekFromISO(selectedDateISO),
    [selectedDateISO]
  );
  const todaySlots = useMemo(
    () => slotsOnDate(allSlots, extraLectures, selectedDateISO, dayOfWeek, semester.working_days),
    [allSlots, extraLectures, selectedDateISO, dayOfWeek, semester.working_days]
  );
  const recordsMap = useMemo(
    () => recordsByDate[selectedDateISO] ?? {},
    [recordsByDate, selectedDateISO]
  );
  const isHoliday = holidayDates.has(selectedDateISO);
  const defaultHolidayName = DEFAULT_HOLIDAY_NAMES[selectedDateISO] ?? null;
  const activeExamLabel = useMemo(() => {
    for (const ep of examPeriods) {
      if (selectedDateISO >= ep.start_date && selectedDateISO <= ep.end_date) {
        return ep.label;
      }
    }
    return null;
  }, [examPeriods, selectedDateISO]);

  // Queue pending updates keyed by `date|slotId` so rapid date switches never drop edits
  const pendingUpdatesRef = useRef<Map<string, { date: string; slotId: string; attended: boolean }>>(
    new Map()
  );
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function flushPendingAttendance(onlyDate?: string) {
    if (!onlyDate && debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const byDate = new Map<string, Array<{ slotId: string; attended: boolean }>>();
    for (const [key, item] of pendingUpdatesRef.current.entries()) {
      if (onlyDate && item.date !== onlyDate) continue;
      pendingUpdatesRef.current.delete(key);
      const list = byDate.get(item.date) ?? [];
      list.push({ slotId: item.slotId, attended: item.attended });
      byDate.set(item.date, list);
    }

    for (const [date, updates] of byDate.entries()) {
      await saveBatchAttendanceAction(semester.id, date, updates);
    }
  }

  useEffect(() => {
    const pendingMap = pendingUpdatesRef.current;
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (pendingMap.size > 0) {
        const byDate = new Map<
          string,
          Array<{ slotId: string; attended: boolean }>
        >();
        for (const item of pendingMap.values()) {
          const list = byDate.get(item.date) ?? [];
          list.push({ slotId: item.slotId, attended: item.attended });
          byDate.set(item.date, list);
        }
        pendingMap.clear();
        for (const [date, updates] of byDate.entries()) {
          void saveBatchAttendanceAction(semester.id, date, updates);
        }
      }
    };
  }, [semester.id]);

  function navigateToDate(nextDate: string) {
    if (!nextDate || nextDate === selectedDateISO) return;
    if (nextDate < semester.start_date || nextDate > todayISO) return;

    const outgoingDate = selectedDateISO;
    // Instant UI switch (0ms) + silent URL sync
    setSelectedDateISO(nextDate);
    if (typeof window !== 'undefined') {
      const nextUrl = nextDate === todayISO ? '/' : `/?date=${nextDate}`;
      window.history.replaceState(null, '', nextUrl);
    }
    // Flush outgoing date changes in the background without blocking UI
    void flushPendingAttendance(outgoingDate);
  }

  const isOffDay = dayOfWeek > semester.working_days && !todaySlots.length && !isHoliday;
  const outsideSemester = selectedDateISO < semester.start_date ||
    Boolean(semester.end_date && selectedDateISO > semester.end_date);
  const isNonLectureDay = outsideSemester || isHoliday || Boolean(activeExamLabel);
  const todayKeys = new Set(
    todaySlots.map((s) => `${s.subject_id}-${s.session_type}`)
  );

  const totalPresentToday = todaySlots.filter(
    (s) => recordsMap[s.id] === 'present'
  ).length;

  function handleCheckSlot(slotId: string, checked: boolean) {
    const targetDate = selectedDateISO;
    setRecordsByDate((prev) => {
      const dayMap = { ...(prev[targetDate] ?? {}) };
      if (checked) {
        dayMap[slotId] = 'present';
      } else {
        delete dayMap[slotId];
      }
      return { ...prev, [targetDate]: dayMap };
    });

    pendingUpdatesRef.current.set(`${targetDate}|${slotId}`, {
      date: targetDate,
      slotId,
      attended: checked,
    });

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void flushPendingAttendance();
    }, 1200);
  }

  function handleMarkAllPresent() {
    if (isNonLectureDay || todaySlots.length === 0) return;
    const targetDate = selectedDateISO;

    setRecordsByDate((prev) => {
      const dayMap = { ...(prev[targetDate] ?? {}) };
      for (const slot of todaySlots) {
        dayMap[slot.id] = 'present';
      }
      return { ...prev, [targetDate]: dayMap };
    });

    for (const slot of todaySlots) {
      pendingUpdatesRef.current.set(`${targetDate}|${slot.id}`, {
        date: targetDate,
        slotId: slot.id,
        attended: true,
      });
    }

    void flushPendingAttendance();
  }

  function handleToggleHoliday(checked: boolean) {
    const targetDate = selectedDateISO;
    setHolidayDates((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(targetDate);
      } else {
        next.delete(targetDate);
      }
      return next;
    });
    startHolidayTransition(async () => {
      await toggleHolidayAction(semester.id, targetDate, checked);
    });
  }

  const formattedDate = new Date(`${selectedDateISO}T00:00:00`).toLocaleDateString(
    'en-US',
    {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Hero Oceanic Flow Summary Card + Mobile-First Date Switcher */}
      <div className="hero-oceanic flex flex-col gap-4 rounded-2xl p-5 shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-white/85">
                {semester.name} · {getDayName(dayOfWeek)}
              </p>
              {isPastDate && (
                <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                  Editing Past Date
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              {formattedDate}
            </h1>
            {!isOffDay && !isNonLectureDay && (
              <p className="mt-1 text-sm text-white/90">
                Total Present {isPastDate ? 'on This Day' : 'Today'}:{' '}
                <strong>
                  {totalPresentToday} / {todaySlots.length}
                </strong>
              </p>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {isPastDate && (
              <button
                type="button"
                onClick={() => navigateToDate(todayISO)}
                className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#1E3A8A] shadow-sm transition hover:bg-white/90 sm:flex-none"
              >
                Back to Today
              </button>
            )}
            <Link
              href="/dashboard"
              className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-white/20 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/30 sm:flex-none sm:text-sm"
            >
              View Analytics →
            </Link>
          </div>
        </div>

        {/* Mobile-First Date Navigator */}
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl bg-white/15 p-1.5 backdrop-blur-md">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => navigateToDate(shiftISODate(selectedDateISO, -1))}
            aria-label="Previous day"
            className="flex h-10 items-center justify-center rounded-lg bg-slate-900/20 px-3 text-xs font-semibold text-white transition hover:bg-slate-900/30 active:bg-slate-900/40 disabled:cursor-not-allowed disabled:bg-slate-900/10 disabled:text-white/60"
          >
            ← Prev
          </button>

          <div className="flex items-center justify-center px-1">
            <input
              type="date"
              aria-label="Jump to attendance date"
              min={semester.start_date}
              max={todayISO}
              value={selectedDateISO}
              onChange={(e) => navigateToDate(e.target.value)}
              className="h-10 w-full min-w-0 rounded-lg border border-white/30 bg-slate-900/20 px-2.5 text-center text-base font-semibold text-white outline-none [color-scheme:dark] sm:text-sm"
            />
          </div>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => navigateToDate(shiftISODate(selectedDateISO, 1))}
            aria-label="Next day"
            className="flex h-10 items-center justify-center rounded-lg bg-slate-900/20 px-3 text-xs font-semibold text-white transition hover:bg-slate-900/30 active:bg-slate-900/40 disabled:cursor-not-allowed disabled:bg-slate-900/10 disabled:text-white/60"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Compact Push Notification Opt-In Prompt */}
      <PushNotificationToggle compact />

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

      {!isNonLectureDay && (
        <ExtraLectureForm key={selectedDateISO} date={selectedDateISO}
          semesterId={semester.id} subjects={subjects} slots={todaySlots} />
      )}

      {/* Off-day vs Working day */}
      {outsideSemester ? (
        <p className="glass-card rounded-2xl p-5 text-center">This date is outside your semester.</p>
      ) : isOffDay ? (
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
          {isNonLectureDay && (
            <div className="glass-card rounded-xl border-l-4 border-l-[#2563EB] px-4 py-3 text-sm text-slate-800 dark:text-zinc-200">
              {activeExamLabel ? (
                <>
                  Today is during <strong>{activeExamLabel}</strong>. Regular
                  lectures and labs are excluded from attendance today.
                </>
              ) : defaultHolidayName ? (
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

          {todaySlots.length > 0 && !isNonLectureDay && (
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                {isPastDate
                  ? 'Check or uncheck classes to update your attendance for this past day.'
                  : 'Check off the classes you attended today.'}
              </p>
              <button
                type="button"
                disabled={totalPresentToday === todaySlots.length}
                onClick={handleMarkAllPresent}
                className="badge-present flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:brightness-105 active:scale-[0.99] disabled:cursor-default disabled:opacity-80 sm:min-h-[38px] sm:w-auto sm:py-2 sm:text-xs"
              >
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                {totalPresentToday === todaySlots.length
                  ? 'All Marked Present'
                  : 'All Present'}
              </button>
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
                  <div key={slot.id}>
                  <label
                    className={`glass-card flex cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 transition select-none ${
                      isNonLectureDay
                        ? 'cursor-not-allowed opacity-60'
                        : isPresent
                          ? 'ring-2 ring-[#059669]/60'
                          : 'hover:ring-2 hover:ring-[#2563EB]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <input
                        type="checkbox"
                        disabled={isNonLectureDay}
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
                              : slot.id.startsWith('extra:') ? 'Extra lecture' : 'Lecture'}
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
                        isNonLectureDay
                          ? 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                          : isPresent
                            ? 'badge-present shadow-xs'
                            : isPastDate
                              ? 'badge-absent shadow-xs'
                              : 'badge-warning shadow-xs'
                      }`}
                    >
                      {activeExamLabel
                        ? activeExamLabel
                        : isHoliday
                          ? 'Holiday'
                          : isPresent
                            ? 'Present'
                            : isPastDate
                              ? 'Absent'
                              : 'Pending'}
                    </span>
                  </label>
                  {slot.id.startsWith('extra:') && (
                    <div className="mt-1 text-right">
                      <button type="button" className="px-2 py-1 text-xs font-semibold text-red-600"
                        onClick={async () => {
                          if (!window.confirm('Remove this extra lecture and its attendance for ' + selectedDateISO + '?')) return;
                          try {
                            const result = await removeExtraLecture(semester.id, slot.id);
                            if (result.error) window.alert(result.error);
                            else pendingUpdatesRef.current.delete(selectedDateISO + '|' + slot.id);
                          } catch {
                            window.alert('Unable to remove the lecture. Please try again.');
                          }
                        }}>Remove extra lecture</button>
                    </div>
                  )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Holiday Toggle at Bottom */}
          {!defaultHolidayName && !activeExamLabel && (
            <div className="glass-card mt-2 flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {isPastDate ? 'Was this day a Holiday?' : 'Today is a Holiday?'}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Check this if college was closed — attendance won&apos;t
                  be counted for any subject on this date.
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
