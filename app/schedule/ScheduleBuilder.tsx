'use client';

import { useState, useTransition } from 'react';
import type { AdminTemplateRecord } from '@/lib/admin-data';
import { ButtonSpinner } from '@/components/Loader';
import {
  formatTime12h,
  generateDaySlots,
  getDayName,
  getTodayISTDateISO,
  type GeneratedSlot,
} from '@/lib/time-slots';
import type {
  DayConfigRecord,
  ExamPeriodRecord,
  ExamType,
  ScheduleSlotRecord,
  SemesterRecord,
  SubjectRecord,
} from '@/lib/schedule-data';
import {
  saveScheduleAction,
  updateSemesterDatesAction,
  type ExamPeriodInput,
  type SubjectInput,
} from './actions';

const DEFAULT_EXAM_SLOTS: { examType: ExamType; label: string }[] = [
  { examType: 'sessional_1', label: 'Sessional 1' },
  { examType: 'sessional_2', label: 'Sessional 2' },
  { examType: 'sessional_3', label: 'Sessional 3' },
  { examType: 'end_sem', label: 'End Semester Exam' },
];

interface DayTimingState {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hasLunch: boolean;
  lunchStart: string;
  lunchEnd: string;
}

interface SlotAssignment {
  subjectTempId: string;
  sessionType: 'lecture' | 'lab';
}

function NumericStepper({
  value,
  min,
  max,
  ariaLabel,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  ariaLabel: string;
  onChange: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function step(delta: number) {
    const next = Math.max(min, Math.min(max, value + delta));
    setDraft(null);
    onChange(next);
  }

  return (
    <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white/90 dark:border-zinc-700 dark:bg-zinc-950/80">
      <button
        type="button"
        aria-label={`Decrease ${ariaLabel}`}
        disabled={value <= min}
        onClick={() => step(-1)}
        className="flex h-10 w-11 shrink-0 items-center justify-center border-r border-slate-200 text-base font-bold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={ariaLabel}
        value={draft ?? String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits === '') {
            setDraft('');
            return;
          }
          const clamped = Math.max(min, Math.min(max, Number(digits)));
          setDraft(String(clamped));
          onChange(clamped);
        }}
        onBlur={() => setDraft(null)}
        className="h-10 w-full min-w-0 bg-transparent px-2 text-center text-sm font-semibold text-slate-900 outline-none dark:text-zinc-100"
      />
      <button
        type="button"
        aria-label={`Increase ${ariaLabel}`}
        disabled={value >= max}
        onClick={() => step(1)}
        className="flex h-10 w-11 shrink-0 items-center justify-center border-l border-slate-200 text-base font-bold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        +
      </button>
    </div>
  );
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

function parseSemesterNumber(name?: string | null): number {
  if (!name) return 1;
  const match = name.match(/\d+/);
  const parsed = match ? Number(match[0]) : 1;
  return parsed >= 1 && parsed <= 12 ? parsed : 1;
}

function buildInitialAssignments(
  dayConfigs: DayConfigRecord[],
  existingSlots: ScheduleSlotRecord[]
): Record<string, SlotAssignment> {
  const map: Record<string, SlotAssignment> = {};
  if (existingSlots.length === 0) return map;

  for (const dc of dayConfigs) {
    const generated = generateDaySlots(
      dc.start_time,
      dc.end_time,
      dc.lunch_start,
      dc.lunch_end
    );
    const daySlots = existingSlots.filter(
      (s) => s.day_of_week === dc.day_of_week
    );
    for (const es of daySlots) {
      const matched =
        generated.find((g) => g.startTime === es.start_time) ??
        generated.find((g) => g.slotOrder === es.slot_order);
      if (matched) {
        map[`${dc.day_of_week}-${matched.slotOrder}`] = {
          subjectTempId: es.subject_id,
          sessionType: es.session_type,
        };
      }
    }
  }
  return map;
}

export function ScheduleBuilder({
  existingSemester,
  existingSubjects,
  existingDayConfigs,
  existingSlots,
  existingExamPeriods = [],
  defaultStartDate,
  defaultEndDate,
  defaultDivision = '',
  defaultBatch = '',
  adminTemplates = [],
}: {
  existingSemester: SemesterRecord | null;
  existingSubjects: SubjectRecord[];
  existingDayConfigs: DayConfigRecord[];
  existingSlots: ScheduleSlotRecord[];
  existingExamPeriods?: ExamPeriodRecord[];
  defaultStartDate?: string | null;
  defaultEndDate?: string | null;
  defaultDivision?: string;
  defaultBatch?: string;
  adminTemplates?: AdminTemplateRecord[];
}) {
  const initialTemplate =
    !existingSemester && defaultDivision && defaultBatch
      ? adminTemplates.find(
          (t) => t.division === defaultDivision && t.batch === defaultBatch
        ) ?? null
      : null;

  const [isEditing, setIsEditing] = useState(!existingSemester);
  const [isEditingDates, setIsEditingDates] = useState(false);
  const [datesError, setDatesError] = useState<string | null>(null);
  const [datesSuccess, setDatesSuccess] = useState<string | null>(null);
  const [isSavingDates, startDatesTransition] = useTransition();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [selectedDivision, setSelectedDivision] = useState(defaultDivision);
  const [selectedBatch, setSelectedBatch] = useState(defaultBatch);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    initialTemplate?.id ?? ''
  );

  const availableDivisions = Array.from(
    new Set(adminTemplates.map((t) => t.division))
  );
  const availableBatchesForDiv = selectedDivision
    ? Array.from(
        new Set(
          adminTemplates
            .filter((t) => t.division === selectedDivision)
            .map((t) => t.batch)
        )
      )
    : [];

  const [semesterNumber, setSemesterNumber] = useState<number>(
    initialTemplate?.semester_number ?? parseSemesterNumber(existingSemester?.name)
  );
  const [workingDays, setWorkingDays] = useState<number>(
    existingSemester?.working_days ?? initialTemplate?.working_days ?? 5
  );
  const [startDate, setStartDate] = useState<string>(
    existingSemester?.start_date ?? defaultStartDate ?? getTodayISTDateISO()
  );
  const [endDate, setEndDate] = useState<string>(
    existingSemester?.end_date ??
      initialTemplate?.semester_end_date ??
      defaultEndDate ??
      ''
  );
  const [examPeriods, setExamPeriods] = useState<ExamPeriodInput[]>(() =>
    DEFAULT_EXAM_SLOTS.map((slot) => {
      const found =
        existingExamPeriods.find((ep) => ep.exam_type === slot.examType) ??
        initialTemplate?.exam_periods.find((ep) => ep.examType === slot.examType);
      const start =
        found && 'start_date' in found
          ? found.start_date
          : found?.startDate ?? '';
      const end =
        found && 'end_date' in found ? found.end_date : found?.endDate ?? '';
      return {
        examType: slot.examType,
        label: slot.label,
        startDate: start,
        endDate: end,
      };
    })
  );
  const [subjects, setSubjects] = useState<SubjectInput[]>(() =>
    existingSubjects.length > 0
      ? existingSubjects.map((s) => ({
          tempId: s.id,
          name: s.name,
          hasLecture: s.has_lecture,
          hasLab: s.has_lab,
        }))
      : initialTemplate && initialTemplate.subjects.length > 0
        ? initialTemplate.subjects
        : [
            {
              tempId: 'subj-1',
              name: '',
              hasLecture: true,
              hasLab: false,
            },
          ]
  );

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
    if (initialTemplate && initialTemplate.day_configs.length > 0) {
      return initialTemplate.day_configs.map((dc) => ({
        dayOfWeek: dc.dayOfWeek,
        startTime: dc.startTime,
        endTime: dc.endTime,
        hasLunch: Boolean(dc.lunchStart && dc.lunchEnd),
        lunchStart: dc.lunchStart ?? '12:45',
        lunchEnd: dc.lunchEnd ?? '13:30',
      }));
    }
    return buildDefaultTimings(5);
  });

  // Pre-populated from existingSlots so editing doesn't rewrite from scratch!
  const [assignments, setAssignments] = useState<Record<string, SlotAssignment>>(
    () => {
      if (existingSlots.length > 0) {
        return buildInitialAssignments(existingDayConfigs, existingSlots);
      }
      if (initialTemplate) {
        const map: Record<string, SlotAssignment> = {};
        for (const s of initialTemplate.slots) {
          map[`${s.dayOfWeek}-${s.slotOrder}`] = {
            subjectTempId: s.subjectTempId,
            sessionType: s.sessionType,
          };
        }
        return map;
      }
      return {};
    }
  );

  function applyAdminTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const tpl = adminTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSemesterNumber(tpl.semester_number);
    setWorkingDays(tpl.working_days);
    if (tpl.semester_end_date) {
      setEndDate(tpl.semester_end_date);
    }
    if (tpl.subjects.length > 0) {
      setSubjects(tpl.subjects);
    }
    if (tpl.day_configs.length > 0) {
      setDayTimings(
        tpl.day_configs.map((dc) => ({
          dayOfWeek: dc.dayOfWeek,
          startTime: dc.startTime,
          endTime: dc.endTime,
          hasLunch: Boolean(dc.lunchStart && dc.lunchEnd),
          lunchStart: dc.lunchStart ?? '12:45',
          lunchEnd: dc.lunchEnd ?? '13:30',
        }))
      );
    }
    if (tpl.exam_periods.length > 0) {
      setExamPeriods(
        DEFAULT_EXAM_SLOTS.map((slot) => {
          const found = tpl.exam_periods.find(
            (ep) => ep.examType === slot.examType
          );
          return {
            examType: slot.examType,
            label: slot.label,
            startDate: found?.startDate ?? '',
            endDate: found?.endDate ?? '',
          };
        })
      );
    }
    const nextAssign: Record<string, SlotAssignment> = {};
    for (const s of tpl.slots) {
      nextAssign[`${s.dayOfWeek}-${s.slotOrder}`] = {
        subjectTempId: s.subjectTempId,
        sessionType: s.sessionType,
      };
    }
    setAssignments(nextAssign);
    setError(null);
  }

  function handleSaveSelectedTemplate() {
    const tpl = adminTemplates.find((t) => t.id === selectedTemplateId);
    if (!tpl || !validateStep1()) return;
    startTransition(async () => {
      const res = await saveScheduleAction({
        existingSemesterId: existingSemester?.id ?? null,
        semesterNumber,
        workingDays,
        startDate,
        endDate: endDate || null,
        examPeriods: examPeriods.filter((ep) => ep.startDate && ep.endDate),
        subjects,
        dayConfigs: dayTimings.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          lunchStart: d.hasLunch ? d.lunchStart : null,
          lunchEnd: d.hasLunch ? d.lunchEnd : null,
        })),
        slots: tpl.slots,
        division: selectedDivision || undefined,
        batch: selectedBatch || undefined,
      });
      if (res?.error) {
        setError(res.error);
      }
    });
  }

  function handleSelectDivisionInSchedule(nextDiv: string) {
    setSelectedDivision(nextDiv);
    setSelectedBatch('');
    setSelectedTemplateId('');
  }

  function handleSelectBatchInSchedule(nextBatch: string) {
    setSelectedBatch(nextBatch);
    if (!nextBatch) {
      setSelectedTemplateId('');
      return;
    }
    const match = adminTemplates.find(
      (t) => t.division === selectedDivision && t.batch === nextBatch
    );
    if (match) {
      applyAdminTemplate(match.id);
    } else {
      setSelectedTemplateId('');
    }
  }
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

  function updateSubject(tempId: string, patch: Partial<SubjectInput>) {
    setSubjects((prev) =>
      prev.map((s) => (s.tempId === tempId ? { ...s, ...patch } : s))
    );
  }

  function updateDayTiming(dayOfWeek: number, patch: Partial<DayTimingState>) {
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
    const defaultType: 'lecture' | 'lab' = subj?.hasLecture ? 'lecture' : 'lab';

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
      if (sessionType === 'lab' && slots[index + 1]) {
        delete next[`${dayOfWeek}-${slots[index + 1].slotOrder}`];
      }
      return next;
    });
  }

  function updateExamPeriod(
    examType: ExamType,
    field: 'startDate' | 'endDate',
    value: string
  ) {
    setExamPeriods((prev) =>
      prev.map((ep) =>
        ep.examType === examType ? { ...ep, [field]: value } : ep
      )
    );
  }

  function validateStep1(): boolean {
    if (semesterNumber < 1 || semesterNumber > 12) {
      setError('Semester number must be between 1 and 12.');
      return false;
    }
    if (!startDate || !endDate) {
      setError('Please enter both Semester Start Date and Semester End Date.');
      return false;
    }
    if (endDate <= startDate) {
      setError('Semester end date must be after semester start date.');
      return false;
    }
    for (const ep of examPeriods) {
      if (!ep.startDate || !ep.endDate) {
        setError(`Please enter both Start and End dates for ${ep.label}.`);
        return false;
      }
      if (ep.endDate < ep.startDate) {
        setError(`${ep.label} end date must be on or after start date.`);
        return false;
      }
    }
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
        existingSemesterId: existingSemester?.id ?? null,
        semesterNumber,
        workingDays,
        startDate,
        endDate: endDate || null,
        examPeriods: examPeriods.filter((ep) => ep.startDate && ep.endDate),
        subjects,
        dayConfigs: dayTimings.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          lunchStart: d.hasLunch ? d.lunchStart : null,
          lunchEnd: d.hasLunch ? d.lunchEnd : null,
        })),
        slots: builtSlots,
        division: selectedDivision || undefined,
        batch: selectedBatch || undefined,
      });
      if (res?.error) {
        setError(res.error);
      }
    });
  }

  function handleSaveQuickDates(e: React.FormEvent) {
    e.preventDefault();
    if (!existingSemester) return;
    setDatesError(null);
    setDatesSuccess(null);

    if (!startDate || !endDate) {
      setDatesError('Please enter both Semester Start Date and Semester End Date.');
      return;
    }
    if (endDate <= startDate) {
      setDatesError('Semester end date must be after semester start date.');
      return;
    }

    startDatesTransition(async () => {
      const res = await updateSemesterDatesAction(
        existingSemester.id,
        startDate,
        endDate
      );
      if (res.error) {
        setDatesError(res.error);
      } else {
        setDatesSuccess(res.success ?? 'Semester dates updated.');
        setIsEditingDates(false);
      }
    });
  }

  // View existing schedule summary
  if (existingSemester && !isEditing) {
    return (
      <div className="flex flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60EFFF]">
                Active Timetable
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-zinc-100">
                {existingSemester.name}
                {selectedDivision && (
                  <span className="ml-2 inline-block rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 align-middle text-xs font-semibold text-[#2563EB] dark:text-[#60EFFF]">
                    Div {selectedDivision}
                    {selectedBatch ? ` · ${selectedBatch}` : ''}
                  </span>
                )}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                {existingSemester.working_days} working days/week (Mon–
                {getDayName(existingSemester.working_days)}) ·{' '}
                {startDate}
                {endDate ? ` to ${endDate}` : ''}
              </p>
              {existingExamPeriods.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {existingExamPeriods.map((ep) => (
                    <span
                      key={ep.id}
                      className="badge-warning rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    >
                      {ep.label}: {ep.start_date} to {ep.end_date}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setDatesError(null);
                  setDatesSuccess(null);
                  setIsEditingDates((prev) => !prev);
                }}
                className="w-full rounded-xl border border-[#2563EB]/40 bg-white/80 px-4 py-2.5 text-sm font-semibold text-[#2563EB] transition hover:bg-[#2563EB]/10 sm:w-auto dark:border-[#60EFFF]/40 dark:bg-zinc-900/80 dark:text-[#60EFFF]"
              >
                {isEditingDates ? 'Close Dates' : 'Change Semester Dates'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveDay(1);
                  setStep(1);
                  setIsEditing(true);
                }}
                className="btn-corporate w-full rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition sm:w-auto"
              >
                Edit Schedule
              </button>
            </div>
          </div>

          {datesSuccess && (
            <div className="badge-present rounded-xl px-3.5 py-2.5 text-xs font-semibold shadow-xs">
              {datesSuccess}
            </div>
          )}

          {isEditingDates && (
            <form
              onSubmit={handleSaveQuickDates}
              className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white/75 p-4 dark:border-zinc-800 dark:bg-zinc-950/75"
            >
              <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                Update Semester Start &amp; End Dates (attendance alerts &amp;
                calculations update automatically):
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Semester Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Semester End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                  />
                </div>
              </div>
              {datesError && (
                <p className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                  {datesError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={isSavingDates}
                  className="btn-corporate flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition disabled:opacity-60"
                >
                  {isSavingDates && <ButtonSpinner />}
                  {isSavingDates ? 'Saving...' : 'Save Dates'}
                </button>
              </div>
            </form>
          )}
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
                className="glass-card rounded-2xl p-5"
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
                        className="flex items-center justify-between rounded-xl border border-white/60 bg-white/60 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950/60"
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
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            slot.session_type === 'lab'
                              ? 'bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white'
                              : 'bg-gradient-to-r from-[#0974F1] to-[#60EFFF] text-white'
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
  const isLastWorkingDay = activeDay === workingDays;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {existingSemester ? 'Update College Timetable' : 'Create College Timetable'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Step {step} of 3:{' '}
            {step === 1
              ? 'Semester, Working Days & Subjects'
              : step === 2
                ? 'College Timings & Lunch Break'
                : `Assign Lectures & Labs (${getDayName(activeDay)})`}
          </p>
        </div>
        {existingSemester && (
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-xl border border-slate-300/80 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Stepper indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: '1. Subjects' },
          { num: 2, label: '2. Timings' },
          { num: 3, label: '3. Timetable' },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            onClick={() => {
              if (item.num < step || existingSemester) {
                setStep(item.num as 1 | 2 | 3);
              }
            }}
            className={`rounded-xl px-2 py-2.5 text-center text-xs font-semibold transition sm:px-3 ${
              step === item.num
                ? 'btn-corporate shadow-sm'
                : step > item.num
                  ? 'badge-present shadow-xs'
                  : 'glass-card text-slate-600 dark:text-zinc-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="badge-absent rounded-xl px-4 py-3 text-sm font-medium shadow-xs">
          {error}
        </div>
      )}

      {/* STEP 1: Working Days, Semester Number & Subjects */}
      {step === 1 && (
        <div className="glass-card flex flex-col gap-6 rounded-2xl p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Semester Number (1–12)
              </label>
              <NumericStepper
                value={semesterNumber}
                min={1}
                max={12}
                ariaLabel="Semester Number"
                onChange={setSemesterNumber}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Working Days / Week (1–7)
              </label>
              <NumericStepper
                value={workingDays}
                min={1}
                max={7}
                ariaLabel="Working Days per Week"
                onChange={handleWorkingDaysChange}
              />
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Mon to {getDayName(workingDays)}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Semester Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:[color-scheme:dark]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Semester End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:[color-scheme:dark]"
              />
            </div>
          </div>

          {/* Admin-Published Division / Batch Timetable Loader */}
          {adminTemplates.length > 0 && (
            <div className="rounded-2xl border border-[#2563EB]/30 bg-[#2563EB]/5 p-4 dark:border-[#60EFFF]/30 dark:bg-[#0974F1]/10">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-[#60EFFF]">
                Department Division &amp; Batch Preset
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-300">
                Select or switch your Division &amp; Batch to auto-fill lectures,
                2-hour labs, and timings.
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Division
                  </label>
                  <select
                    value={selectedDivision}
                    onChange={(e) =>
                      handleSelectDivisionInSchedule(e.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">Custom Timetable (Manual)</option>
                    {availableDivisions.map((div) => (
                      <option key={div} value={div}>
                        Division {div}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Batch
                  </label>
                  <select
                    value={selectedBatch}
                    disabled={!selectedDivision}
                    onChange={(e) => handleSelectBatchInSchedule(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">
                      {selectedDivision
                        ? 'Select batch'
                        : 'Select division first'}
                    </option>
                    {availableBatchesForDiv.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedTemplateId && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white/80 px-3.5 py-2.5 dark:bg-zinc-900/80">
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                    Loaded Div {selectedDivision} · Batch {selectedBatch}
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleSaveSelectedTemplate}
                    className="badge-present flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition hover:brightness-105 disabled:opacity-60 sm:w-auto"
                  >
                    {isPending && <ButtonSpinner />}
                    {isPending ? 'Saving...' : 'Save Built-In Timetable'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3 Sessionals & End Sem Exam Dates */}
          <div className="border-t border-slate-200/70 pt-5 dark:border-zinc-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Exam Schedule (3 Sessionals &amp; End Semester)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Regular lectures and labs are automatically excluded during
                these exam dates so your 75% math stays accurate.
              </p>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {examPeriods.map((ep) => (
                <div
                  key={ep.examType}
                  className="flex flex-col gap-2 rounded-xl border border-white/60 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    {ep.label}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                        Start Date
                      </span>
                      <input
                        type="date"
                        required
                        aria-label={`${ep.label} start date`}
                        value={ep.startDate}
                        onChange={(e) =>
                          updateExamPeriod(ep.examType, 'startDate', e.target.value)
                        }
                        className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
                        End Date
                      </span>
                      <input
                        type="date"
                        required
                        aria-label={`${ep.label} end date`}
                        value={ep.endDate}
                        onChange={(e) =>
                          updateExamPeriod(ep.examType, 'endDate', e.target.value)
                        }
                        className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200/70 pt-5 dark:border-zinc-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                className="rounded-xl border border-[#2563EB] px-3 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#2563EB]/10 dark:border-[#60EFFF] dark:text-[#60EFFF]"
              >
                + Add Subject
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {subjects.map((subj, idx) => (
                <div
                  key={subj.tempId}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 shadow-2xs sm:p-4 dark:border-zinc-800 dark:bg-zinc-950/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                      Subject #{idx + 1}
                    </span>
                    {subjects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSubject(subj.tempId)}
                        className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[#DC2626] transition hover:bg-red-50 active:bg-red-100 dark:text-[#F87171] dark:hover:bg-red-950/40"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    maxLength={100}
                    enterKeyHint="next"
                    autoComplete="off"
                    value={subj.name}
                    onChange={(e) =>
                      updateSubject(subj.tempId, { name: e.target.value })
                    }
                    placeholder="Enter subject name (e.g., Data Structures)"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none transition focus:border-[#2563EB] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
                  />

                  <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
                    <label
                      className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:justify-start sm:px-4 ${
                        subj.hasLecture
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1E3A8A] dark:border-[#60EFFF] dark:bg-[#0974F1]/20 dark:text-[#60EFFF]'
                          : 'border-slate-200 bg-white/80 text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={subj.hasLecture}
                        onChange={(e) =>
                          updateSubject(subj.tempId, {
                            hasLecture: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded accent-[#2563EB]"
                      />
                      Theory Lecture
                    </label>

                    <label
                      className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:justify-start sm:px-4 ${
                        subj.hasLab
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1E3A8A] dark:border-[#60EFFF] dark:bg-[#0974F1]/20 dark:text-[#60EFFF]'
                          : 'border-slate-200 bg-white/80 text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={subj.hasLab}
                        onChange={(e) =>
                          updateSubject(subj.tempId, {
                            hasLab: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded accent-[#2563EB]"
                      />
                      2-Hr Lab
                    </label>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addSubject}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-dashed border-[#2563EB]/60 bg-[#2563EB]/5 px-4 py-2.5 text-sm font-semibold text-[#2563EB] transition hover:bg-[#2563EB]/10 active:bg-[#2563EB]/15 dark:border-[#60EFFF]/50 dark:bg-[#0974F1]/10 dark:text-[#60EFFF]"
              >
                + Add Another Subject
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (validateStep1()) setStep(2);
              }}
              className="btn-corporate w-full rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition sm:w-auto"
            >
              Next: Timings &amp; Lunch Break →
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Day Timings & Lunch Break */}
      {step === 2 && (
        <div className="glass-card flex flex-col gap-5 rounded-2xl p-5 sm:p-6">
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
                className="rounded-xl border border-slate-300 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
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
                  className="flex flex-col gap-3 rounded-xl border border-white/60 bg-white/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {getDayName(cfg.dayOfWeek)}
                    </p>
                    <p className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {previewCount} slots
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        College Start
                      </label>
                      <input
                        type="time"
                        value={cfg.startTime}
                        onChange={(e) =>
                          updateDayTiming(cfg.dayOfWeek, {
                            startTime: e.target.value,
                          })
                        }
                        className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        College End
                      </label>
                      <input
                        type="time"
                        value={cfg.endTime}
                        onChange={(e) =>
                          updateDayTiming(cfg.dayOfWeek, {
                            endTime: e.target.value,
                          })
                        }
                        className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                      />
                    </div>
                  </div>

                  <label className="flex min-h-[36px] w-fit cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={cfg.hasLunch}
                      onChange={(e) =>
                        updateDayTiming(cfg.dayOfWeek, {
                          hasLunch: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-[#2563EB]"
                    />
                    Lunch Break
                  </label>

                  {cfg.hasLunch && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                          Lunch Start
                        </span>
                        <input
                          type="time"
                          value={cfg.lunchStart}
                          onChange={(e) =>
                            updateDayTiming(cfg.dayOfWeek, {
                              lunchStart: e.target.value,
                            })
                          }
                          className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                          Lunch End
                        </span>
                        <input
                          type="time"
                          value={cfg.lunchEnd}
                          onChange={(e) =>
                            updateDayTiming(cfg.dayOfWeek, {
                              lunchEnd: e.target.value,
                            })
                          }
                          className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-900 [color-scheme:light] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full rounded-xl border border-slate-300 bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-white sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (validateStep2()) {
                  setActiveDay(1);
                  setStep(3);
                }
              }}
              className="btn-corporate w-full rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition sm:w-auto"
            >
              Next: Assign Lectures &amp; Labs →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Assign Subjects to Slots */}
      {step === 3 && (
        <div className="glass-card flex flex-col gap-5 rounded-2xl p-5 sm:p-6">
          <div className="flex gap-2 overflow-x-auto border-b border-slate-200/70 pb-3 dark:border-zinc-800">
            {Array.from({ length: workingDays }, (_, idx) => idx + 1).map(
              (day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setActiveDay(day)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    activeDay === day
                      ? 'btn-corporate shadow-sm'
                      : 'bg-white/70 text-slate-700 hover:bg-white dark:bg-zinc-800/70 dark:text-zinc-300'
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
                      <span className="badge-warning rounded-full px-3 py-0.5 text-xs font-semibold shadow-xs">
                        Lunch Break ({formatTime12h(activeDayConfig.lunchStart)}{' '}
                        – {formatTime12h(activeDayConfig.lunchEnd)})
                      </span>
                      <div className="h-px flex-1 bg-amber-300/60 dark:bg-amber-700/50" />
                    </div>
                  )}

                  {occupiedByLab ? (
                    <div className="flex items-center justify-between rounded-xl border border-dashed border-[#2563EB]/40 bg-[#2563EB]/5 px-4 py-3 text-xs text-[#1E3A8A] dark:border-[#60EFFF]/30 dark:text-[#60EFFF]">
                      <span>
                        {formatTime12h(slot.startTime)} –{' '}
                        {formatTime12h(slot.endTime)}
                      </span>
                      <span className="font-medium">
                        Booked by 2-hour Lab above
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 rounded-xl border border-white/60 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="sm:w-44">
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
                        className="h-11 w-full flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:h-10 sm:min-w-[200px] sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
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
                                  ? 'hero-oceanic shadow-xs'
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
                                  ? 'btn-corporate shadow-xs'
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

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => {
                if (activeDay > 1) {
                  setActiveDay((d) => d - 1);
                } else {
                  setStep(2);
                }
              }}
              className="w-full rounded-xl border border-slate-300 bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-white sm:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            >
              ← {activeDay > 1 ? `Previous (${getDayName(activeDay - 1)})` : 'Back'}
            </button>

            {isLastWorkingDay ? (
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveSchedule}
                className="badge-present flex w-full items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isPending && <ButtonSpinner />}
                {isPending
                  ? 'Saving Timetable...'
                  : existingSemester
                    ? 'Update Timetable'
                    : 'Save Timetable'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveDay((d) => d + 1)}
                className="btn-corporate w-full rounded-xl px-6 py-2.5 text-sm font-semibold shadow-sm transition sm:w-auto"
              >
                Next Day ({getDayName(activeDay + 1)}) →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
