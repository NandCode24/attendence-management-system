'use client';

import { useState, useTransition } from 'react';
import {
  formatTime12h,
  generateDaySlots,
  getDayName,
  type GeneratedSlot,
} from '@/lib/time-slots';
import type {
  DayConfigRecord,
  ScheduleSlotRecord,
  SemesterRecord,
  SubjectRecord,
} from '@/lib/schedule-data';
import {
  resetSemesterAction,
  saveScheduleAction,
  type SubjectInput,
} from './actions';

interface DayTimingState {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hasLunch: boolean;
  lunchStart: string;
  lunchEnd: string;
}

interface SlotAssignment {
  subjectTempId: string; // '' means Free
  sessionType: 'lecture' | 'lab';
}

function getTodayLocalISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildDefaultTimings(workingDays: number): DayTimingState[] {
  return Array.from({ length: workingDays }, (_, idx) => ({
    dayOfWeek: idx + 1,
    startTime: '08:30',
    endTime: '15:30',
    hasLunch: true,
    lunchStart: '12:30',
    lunchEnd: '13:15',
  }));
}

export function ScheduleBuilder({
  existingSemester,
  existingSubjects,
  existingDayConfigs,
  existingSlots,
}: {
  existingSemester: SemesterRecord | null;
  existingSubjects: SubjectRecord[];
  existingDayConfigs: DayConfigRecord[];
  existingSlots: ScheduleSlotRecord[];
}) {
  const [isEditing, setIsEditing] = useState(!existingSemester);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Step 1 state
  const [semesterName, setSemesterName] = useState(
    existingSemester?.name ?? 'Current Semester'
  );
  const [workingDays, setWorkingDays] = useState<number>(
    existingSemester?.working_days ?? 5
  );
  const [startDate, setStartDate] = useState<string>(
    existingSemester?.start_date ?? getTodayLocalISO()
  );
  const [subjects, setSubjects] = useState<SubjectInput[]>(() =>
    existingSubjects.length > 0
      ? existingSubjects.map((s) => ({
          tempId: s.id,
          name: s.name,
          hasLecture: s.has_lecture,
          hasLab: s.has_lab,
        }))
      : [
          {
            tempId: 'subj-1',
            name: '',
            hasLecture: true,
            hasLab: false,
          },
        ]
  );

  // Step 2 state
  const [dayTimings, setDayTimings] = useState<DayTimingState[]>(() => {
    if (existingDayConfigs.length > 0) {
      return existingDayConfigs.map((dc) => ({
        dayOfWeek: dc.day_of_week,
        startTime: dc.start_time,
        endTime: dc.end_time,
        hasLunch: Boolean(dc.lunch_start && dc.lunch_end),
        lunchStart: dc.lunch_start ?? '12:30',
        lunchEnd: dc.lunch_end ?? '13:15',
      }));
    }
    return buildDefaultTimings(5);
  });

  // Step 3 state: key = `${dayOfWeek}-${slotOrder}`
  const [assignments, setAssignments] = useState<Record<string, SlotAssignment>>(
    {}
  );
  const [activeDay, setActiveDay] = useState<number>(1);

  function handleWorkingDaysChange(val: number) {
    const clamped = Math.max(1, Math.min(7, val));
    setWorkingDays(clamped);
    setDayTimings((prev) => {
      const next: DayTimingState[] = [];
      for (let d = 1; d <= clamped; d++) {
        const existing = prev.find((p) => p.dayOfWeek === d);
        next.push(
          existing ?? {
            dayOfWeek: d,
            startTime: prev[0]?.startTime ?? '08:30',
            endTime: prev[0]?.endTime ?? '15:30',
            hasLunch: prev[0]?.hasLunch ?? true,
            lunchStart: prev[0]?.lunchStart ?? '12:30',
            lunchEnd: prev[0]?.lunchEnd ?? '13:15',
          }
        );
      }
      return next;
    });
    if (activeDay > clamped) setActiveDay(1);
  }

  function addSubject() {
    setSubjects((prev) => [
      ...prev,
      {
        tempId: `subj-${Date.now()}-${prev.length}`,
        name: '',
        hasLecture: true,
        hasLab: false,
      },
    ]);
  }

  function removeSubject(tempId: string) {
    setSubjects((prev) => prev.filter((s) => s.tempId !== tempId));
  }

  function updateSubject(
    tempId: string,
    patch: Partial<SubjectInput>
  ) {
    setSubjects((prev) =>
      prev.map((s) => (s.tempId === tempId ? { ...s, ...patch } : s))
    );
  }

  function updateDayTiming(
    dayOfWeek: number,
    patch: Partial<DayTimingState>
  ) {
    setDayTimings((prev) =>
      prev.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d))
    );
  }

  function applyMondayToAll() {
    const monday = dayTimings.find((d) => d.dayOfWeek === 1);
    if (!monday) return;
    setDayTimings((prev) =>
      prev.map((d) => ({
        ...monday,
        dayOfWeek: d.dayOfWeek,
      }))
    );
  }

  function getSlotsForDay(dayOfWeek: number): GeneratedSlot[] {
    const cfg = dayTimings.find((d) => d.dayOfWeek === dayOfWeek);
    if (!cfg) return [];
    return generateDaySlots(
      cfg.startTime,
      cfg.endTime,
      cfg.hasLunch ? cfg.lunchStart : null,
      cfg.hasLunch ? cfg.lunchEnd : null
    );
  }

  function isSlotOccupiedByPrevLab(
    dayOfWeek: number,
    slots: GeneratedSlot[],
    index: number
  ): boolean {
    if (index === 0) return false;
    const prevSlot = slots[index - 1];
    const currSlot = slots[index];
    if (prevSlot.beforeLunch !== currSlot.beforeLunch) return false;
    const prevAssign = assignments[`${dayOfWeek}-${prevSlot.slotOrder}`];
    return Boolean(
      prevAssign?.subjectTempId && prevAssign.sessionType === 'lab'
    );
  }

  function canBookLabAt(
    dayOfWeek: number,
    slots: GeneratedSlot[],
    index: number
  ): boolean {
    const curr = slots[index];
    const next = slots[index + 1];
    if (!curr || !next) return false;
    // Cannot span across lunch break
    if (curr.beforeLunch !== next.beforeLunch) return false;
    return true;
  }

  function setSlotSubject(
    dayOfWeek: number,
    slotOrder: number,
    subjectTempId: string
  ) {
    const key = `${dayOfWeek}-${slotOrder}`;
    if (!subjectTempId) {
      setAssignments((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      return;
    }

    const subj = subjects.find((s) => s.tempId === subjectTempId);
    const defaultType: 'lecture' | 'lab' =
      subj?.hasLecture ? 'lecture' : 'lab';

    setAssignments((prev) => ({
      ...prev,
      [key]: { subjectTempId, sessionType: defaultType },
    }));
  }

  function setSlotType(
    dayOfWeek: number,
    slots: GeneratedSlot[],
    index: number,
    sessionType: 'lecture' | 'lab'
  ) {
    const slot = slots[index];
    const key = `${dayOfWeek}-${slot.slotOrder}`;
    const current = assignments[key];
    if (!current) return;

    setAssignments((prev) => {
      const next = { ...prev, [key]: { ...current, sessionType } };
      // If switching to lab, clear the next slot's independent assignment
      if (sessionType === 'lab' && slots[index + 1]) {
        delete next[`${dayOfWeek}-${slots[index + 1].slotOrder}`];
      }
      return next;
    });
  }

  function validateStep1(): boolean {
    const validSubjects = subjects.filter((s) => s.name.trim().length > 0);
    if (validSubjects.length === 0) {
      setError('Please add at least one subject with a name.');
      return false;
    }
    for (const s of validSubjects) {
      if (!s.hasLecture && !s.hasLab) {
        setError(`"${s.name}" must have Lecture, Lab, or both checked.`);
        return false;
      }
    }
    setSubjects(validSubjects);
    setError(null);
    return true;
  }

  function validateStep2(): boolean {
    for (const cfg of dayTimings) {
      const slots = generateDaySlots(
        cfg.startTime,
        cfg.endTime,
        cfg.hasLunch ? cfg.lunchStart : null,
        cfg.hasLunch ? cfg.lunchEnd : null
      );
      if (slots.length === 0) {
        setError(
          `No valid ~1 hr slots could be generated for ${getDayName(cfg.dayOfWeek)}. Check start/end/lunch times.`
        );
        return false;
      }
    }
    setError(null);
    return true;
  }

  function handleSaveSchedule() {
    setError(null);
    const builtSlots: {
      dayOfWeek: number;
      subjectTempId: string;
      sessionType: 'lecture' | 'lab';
      startTime: string;
      endTime: string;
      slotOrder: number;
    }[] = [];

    for (let d = 1; d <= workingDays; d++) {
      const daySlots = getSlotsForDay(d);
      for (let i = 0; i < daySlots.length; i++) {
        if (isSlotOccupiedByPrevLab(d, daySlots, i)) continue;
        const slot = daySlots[i];
        const assign = assignments[`${d}-${slot.slotOrder}`];
        if (!assign?.subjectTempId) continue;

        const endTime =
          assign.sessionType === 'lab' && daySlots[i + 1]
            ? daySlots[i + 1].endTime
            : slot.endTime;

        builtSlots.push({
          dayOfWeek: d,
          subjectTempId: assign.subjectTempId,
          sessionType: assign.sessionType,
          startTime: slot.startTime,
          endTime,
          slotOrder: slot.slotOrder,
        });
      }
    }

    if (builtSlots.length === 0) {
      setError('Please assign at least one lecture or lab to your timetable.');
      return;
    }

    startTransition(async () => {
      const res = await saveScheduleAction({
        semesterName,
        workingDays,
        startDate,
        subjects,
        dayConfigs: dayTimings.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          lunchStart: d.hasLunch ? d.lunchStart : null,
          lunchEnd: d.hasLunch ? d.lunchEnd : null,
        })),
        slots: builtSlots,
      });
      if (res?.error) {
        setError(res.error);
      }
    });
  }

  function handleResetSemester() {
    if (
      !window.confirm(
        'Reset your current semester schedule and start fresh? This will archive the current schedule.'
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await resetSemesterAction();
      if (res?.error) setError(res.error);
    });
  }

  // View existing schedule summary
  if (existingSemester && !isEditing) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Active Semester
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
              {existingSemester.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              {existingSemester.working_days} working days/week (Mon–
              {getDayName(existingSemester.working_days)}) · Started{' '}
              {existingSemester.start_date}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
            >
              Create New Schedule
            </button>
            <button
              type="button"
              onClick={handleResetSemester}
              disabled={isPending}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              {isPending ? 'Resetting...' : 'Reset for New Semester'}
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from(
            { length: existingSemester.working_days },
            (_, idx) => idx + 1
          ).map((day) => {
            const daySlots = existingSlots.filter(
              (s) => s.day_of_week === day
            );
            return (
              <div
                key={day}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  {getDayName(day)}
                </h2>
                {daySlots.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">
                    No classes scheduled
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {daySlots.map((slot) => (
                      <li
                        key={slot.id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        <div>
                          <p className="font-medium text-slate-900 dark:text-zinc-100">
                            {slot.subject_name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            {formatTime12h(slot.start_time)} –{' '}
                            {formatTime12h(slot.end_time)}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            slot.session_type === 'lab'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                              : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                          }`}
                        >
                          {slot.session_type === 'lab' ? 'Lab (2h)' : 'Lecture'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const activeDaySlots = getSlotsForDay(activeDay);
  const activeDayConfig = dayTimings.find((d) => d.dayOfWeek === activeDay);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Create College Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Step {step} of 3:{' '}
            {step === 1
              ? 'Subjects & Working Days'
              : step === 2
                ? 'College Timings & Lunch Break'
                : 'Assign Lectures & 2-Hour Labs'}
          </p>
        </div>
        {existingSemester && (
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Stepper indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: '1. Subjects & Days' },
          { num: 2, label: '2. Timings & Lunch' },
          { num: 3, label: '3. Assign Slots' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition ${
              step === item.num
                ? 'bg-indigo-600 text-white'
                : step > item.num
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {/* STEP 1: Working Days & Subjects */}
      {step === 1 && (
        <div className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Semester Name
              </label>
              <input
                type="text"
                value={semesterName}
                onChange={(e) => setSemesterName(e.target.value)}
                placeholder="e.g., Sem 4"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Working Days / Week (1–7)
              </label>
              <input
                type="number"
                min={1}
                max={7}
                value={workingDays}
                onChange={(e) =>
                  handleWorkingDaysChange(Number(e.target.value) || 5)
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Mon to {getDayName(workingDays)}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Tracking Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Your Subjects
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Select whether each subject has Theory Lectures, Labs, or both.
                </p>
              </div>
              <button
                type="button"
                onClick={addSubject}
                className="rounded-lg border border-indigo-600 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:border-indigo-400 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
              >
                + Add Subject
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {subjects.map((subj, idx) => (
                <div
                  key={subj.tempId}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <span className="w-6 text-xs font-semibold text-slate-400">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={subj.name}
                    onChange={(e) =>
                      updateSubject(subj.tempId, { name: e.target.value })
                    }
                    placeholder="Subject name (e.g., Data Structures)"
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />

                  <label className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={subj.hasLecture}
                      onChange={(e) =>
                        updateSubject(subj.tempId, {
                          hasLecture: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    Lecture
                  </label>

                  <label className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={subj.hasLab}
                      onChange={(e) =>
                        updateSubject(subj.tempId, { hasLab: e.target.checked })
                      }
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    Lab
                  </label>

                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSubject(subj.tempId)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (validateStep1()) setStep(2);
              }}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Next: Timings &amp; Lunch Break →
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Day Timings & Lunch Break */}
      {step === 2 && (
        <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Daily College Timings &amp; Lunch Break
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                We generate ~1-hour slots automatically around your lunch break
                (e.g., 12:30 or 12:45).
              </p>
            </div>
            {workingDays > 1 && (
              <button
                type="button"
                onClick={applyMondayToAll}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Copy Monday to all days
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {dayTimings.map((cfg) => {
              const previewCount = generateDaySlots(
                cfg.startTime,
                cfg.endTime,
                cfg.hasLunch ? cfg.lunchStart : null,
                cfg.hasLunch ? cfg.lunchEnd : null
              ).length;

              return (
                <div
                  key={cfg.dayOfWeek}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="w-28">
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {getDayName(cfg.dayOfWeek)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {previewCount} slots
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">Start</label>
                    <input
                      type="time"
                      value={cfg.startTime}
                      onChange={(e) =>
                        updateDayTiming(cfg.dayOfWeek, {
                          startTime: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">End</label>
                    <input
                      type="time"
                      value={cfg.endTime}
                      onChange={(e) =>
                        updateDayTiming(cfg.dayOfWeek, {
                          endTime: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>

                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={cfg.hasLunch}
                      onChange={(e) =>
                        updateDayTiming(cfg.dayOfWeek, {
                          hasLunch: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    Lunch Break
                  </label>

                  {cfg.hasLunch && (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={cfg.lunchStart}
                        onChange={(e) =>
                          updateDayTiming(cfg.dayOfWeek, {
                            lunchStart: e.target.value,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                      <span className="text-xs text-slate-400">to</span>
                      <input
                        type="time"
                        value={cfg.lunchEnd}
                        onChange={(e) =>
                          updateDayTiming(cfg.dayOfWeek, {
                            lunchEnd: e.target.value,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (validateStep2()) setStep(3);
              }}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Next: Assign Lectures &amp; Labs →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Assign Subjects to Slots */}
      {step === 3 && (
        <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-zinc-800">
            {Array.from({ length: workingDays }, (_, idx) => idx + 1).map(
              (day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setActiveDay(day)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    activeDay === day
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                  }`}
                >
                  {getDayName(day)}
                </button>
              )
            )}
          </div>

          <div className="flex flex-col gap-3">
            {activeDaySlots.map((slot, index) => {
              const prevSlot = activeDaySlots[index - 1];
              const showLunchDivider =
                activeDayConfig?.hasLunch &&
                prevSlot &&
                prevSlot.beforeLunch &&
                !slot.beforeLunch;

              const occupiedByLab = isSlotOccupiedByPrevLab(
                activeDay,
                activeDaySlots,
                index
              );
              const assign = assignments[`${activeDay}-${slot.slotOrder}`];
              const selectedSubj = subjects.find(
                (s) => s.tempId === assign?.subjectTempId
              );
              const labAllowed = canBookLabAt(
                activeDay,
                activeDaySlots,
                index
              );

              const displayEndTime =
                assign?.sessionType === 'lab' && activeDaySlots[index + 1]
                  ? activeDaySlots[index + 1].endTime
                  : slot.endTime;

              return (
                <div key={slot.slotOrder}>
                  {showLunchDivider && (
                    <div className="my-2 flex items-center gap-3">
                      <div className="h-px flex-1 bg-amber-300/60 dark:bg-amber-700/50" />
                      <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Lunch Break ({formatTime12h(activeDayConfig.lunchStart)}{' '}
                        – {formatTime12h(activeDayConfig.lunchEnd)})
                      </span>
                      <div className="h-px flex-1 bg-amber-300/60 dark:bg-amber-700/50" />
                    </div>
                  )}

                  {occupiedByLab ? (
                    <div className="flex items-center justify-between rounded-xl border border-dashed border-purple-300 bg-purple-50/50 px-4 py-3 text-xs text-purple-700 dark:border-purple-800 dark:bg-purple-950/20 dark:text-purple-300">
                      <span>
                        {formatTime12h(slot.startTime)} –{' '}
                        {formatTime12h(slot.endTime)}
                      </span>
                      <span className="font-medium">
                        Booked by 2-hour Lab above
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                      <div className="w-40">
                        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {formatTime12h(slot.startTime)} –{' '}
                          {formatTime12h(displayEndTime)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {assign?.sessionType === 'lab'
                            ? '2-hour Lab slot'
                            : `Slot #${slot.slotOrder}`}
                        </p>
                      </div>

                      <select
                        value={assign?.subjectTempId ?? ''}
                        onChange={(e) =>
                          setSlotSubject(
                            activeDay,
                            slot.slotOrder,
                            e.target.value
                          )
                        }
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        <option value="">Free / No Class</option>
                        {subjects.map((s) => (
                          <option key={s.tempId} value={s.tempId}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      {selectedSubj && (
                        <div className="flex items-center gap-2">
                          {selectedSubj.hasLecture && (
                            <button
                              type="button"
                              onClick={() =>
                                setSlotType(
                                  activeDay,
                                  activeDaySlots,
                                  index,
                                  'lecture'
                                )
                              }
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                assign?.sessionType === 'lecture'
                                  ? 'bg-sky-600 text-white'
                                  : 'border border-slate-300 text-slate-700 dark:border-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              Lecture (1h)
                            </button>
                          )}

                          {selectedSubj.hasLab && (
                            <button
                              type="button"
                              disabled={!labAllowed}
                              title={
                                labAllowed
                                  ? 'Books 2 consecutive slots'
                                  : 'Needs 2 consecutive slots before break or end of day'
                              }
                              onClick={() =>
                                setSlotType(
                                  activeDay,
                                  activeDaySlots,
                                  index,
                                  'lab'
                                )
                              }
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                assign?.sessionType === 'lab'
                                  ? 'bg-purple-600 text-white'
                                  : 'border border-slate-300 text-slate-700 dark:border-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              Lab (2h)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSaveSchedule}
              className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? 'Saving Timetable...' : 'Save Timetable'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
