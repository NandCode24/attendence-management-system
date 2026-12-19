'use client';

import { useState, useTransition } from 'react';
import type {
  ExamPeriodInput,
  SlotInput,
  SubjectInput,
} from '@/app/schedule/actions';
import { ButtonSpinner } from '@/components/Loader';
import type { AdminTemplateRecord } from '@/lib/admin-data';
import {
  COURSE_CATALOG,
  getBranchesForCourse,
  YEAR_OPTIONS,
} from '@/lib/branches';
import type { ExamType } from '@/lib/schedule-data';
import {
  formatTime12h,
  generateDaySlots,
  getDayName,
} from '@/lib/time-slots';
import {
  deleteAdminTemplateAction,
  saveAdminDivisionAction,
} from './actions';

interface DayTimingState {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  hasLunch: boolean;
  lunchStart: string;
  lunchEnd: string;
}

interface BatchDraft {
  id: string;
  name: string;
  assignments: Record<string, { subjectTempId: string; sessionType: 'lecture' | 'lab' }>;
}

const EXAM_SLOTS: { examType: ExamType; label: string }[] = [
  { examType: 'sessional_1', label: 'Sessional 1' },
  { examType: 'sessional_2', label: 'Sessional 2' },
  { examType: 'sessional_3', label: 'Sessional 3' },
  { examType: 'end_sem', label: 'External Exam (End Sem)' },
];

function buildDefaultTimings(days: number): DayTimingState[] {
  return Array.from({ length: days }, (_, idx) => ({
    dayOfWeek: idx + 1,
    startTime: '08:30',
    endTime: '15:30',
    hasLunch: true,
    lunchStart: '12:45',
    lunchEnd: '13:30',
  }));
}

function AdminStepper({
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
  return (
    <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      <button
        type="button"
        aria-label={`Decrease ${ariaLabel}`}
        disabled={value <= min}
        onClick={() => {
          setDraft(null);
          onChange(Math.max(min, value - 1));
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center border-r border-slate-200 text-base font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 sm:h-10 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
        className="h-11 w-full min-w-0 bg-transparent px-2 text-center text-base font-semibold text-slate-900 outline-none sm:h-10 sm:text-sm dark:text-zinc-100"
      />
      <button
        type="button"
        aria-label={`Increase ${ariaLabel}`}
        disabled={value >= max}
        onClick={() => {
          setDraft(null);
          onChange(Math.min(max, value + 1));
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center border-l border-slate-200 text-base font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 sm:h-10 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        +
      </button>
    </div>
  );
}

export function AdminTimetableManager({
  templates,
}: {
  templates: AdminTemplateRecord[];
}) {
  const [course, setCourse] = useState('B.Tech (4 Years)');
  const [branch, setBranch] = useState('Computer Engineering (CE)');
  const [year, setYear] = useState('2nd Year');
  const [semesterNumber, setSemesterNumber] = useState(4);
  const [division, setDivision] = useState('A');
  const [workingDays, setWorkingDays] = useState(5);
  const [semesterEndDate, setSemesterEndDate] = useState('');
  const [syncExistingUsers, setSyncExistingUsers] = useState(true);

  const [examPeriods, setExamPeriods] = useState<ExamPeriodInput[]>(() =>
    EXAM_SLOTS.map((e) => ({ ...e, startDate: '', endDate: '' }))
  );

  const [subjects, setSubjects] = useState<SubjectInput[]>([
    { tempId: 'adm-subj-1', name: '', hasLecture: true, hasLab: true },
  ]);
  const [dayTimings, setDayTimings] = useState<DayTimingState[]>(() =>
    buildDefaultTimings(5)
  );

  const [batches, setBatches] = useState<BatchDraft[]>([
    { id: 'b-1', name: 'A1', assignments: {} },
    { id: 'b-2', name: 'A2', assignments: {} },
    { id: 'b-3', name: 'A3', assignments: {} },
    { id: 'b-4', name: 'A4', assignments: {} },
  ]);
  const [activeBatchId, setActiveBatchId] = useState('b-1');
  const [activeDay, setActiveDay] = useState(1);

  const [statusMsg, setStatusMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const availableBranches = getBranchesForCourse(course).filter(
    (b) => b !== 'Other'
  );

  function handleCourseChange(nextCourse: string) {
    setCourse(nextCourse);
    const nextBranches = getBranchesForCourse(nextCourse).filter(
      (b) => b !== 'Other'
    );
    setBranch(nextBranches[0] ?? 'Other');
  }

  function handleDivisionChange(nextDiv: string) {
    const prevPrefix = division.trim() || 'B';
    const nextPrefix = nextDiv.trim() || 'B';
    setDivision(nextDiv);
    setBatches((prev) =>
      prev.map((b, idx) => {
        const trimmed = b.name.trim();
        const isAutoNamed =
          trimmed === '' ||
          trimmed === `${prevPrefix}${idx + 1}` ||
          /^[A-Za-z]+\d+$/.test(trimmed);
        return isAutoNamed
          ? { ...b, name: `${nextPrefix}${idx + 1}` }
          : b;
      })
    );
  }

  function handleWorkingDaysChange(val: number) {
    const clamped = Math.max(1, Math.min(7, val));
    setWorkingDays(clamped);
    setDayTimings((prev) => {
      const next: DayTimingState[] = [];
      for (let d = 1; d <= clamped; d++) {
        const found = prev.find((p) => p.dayOfWeek === d);
        next.push(
          found ?? {
            dayOfWeek: d,
            startTime: prev[0]?.startTime ?? '08:30',
            endTime: prev[0]?.endTime ?? '15:30',
            hasLunch: prev[0]?.hasLunch ?? true,
            lunchStart: prev[0]?.lunchStart ?? '12:45',
            lunchEnd: prev[0]?.lunchEnd ?? '13:30',
          }
        );
      }
      return next;
    });
    if (activeDay > clamped) setActiveDay(1);
  }

  function handleBatchCountChange(count: number) {
    const clamped = Math.max(1, Math.min(8, count));
    setBatches((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) {
        const sliced = prev.slice(0, clamped);
        if (!sliced.some((b) => b.id === activeBatchId)) {
          setActiveBatchId(sliced[0].id);
        }
        return sliced;
      }
      const next = [...prev];
      const prefix = division.trim() || 'B';
      for (let i = prev.length; i < clamped; i++) {
        next.push({
          id: `b-${Date.now()}-${i}`,
          name: `${prefix}${i + 1}`,
          assignments: {},
        });
      }
      return next;
    });
  }

  function addSubject() {
    setSubjects((prev) => [
      ...prev,
      {
        tempId: `adm-subj-${Date.now()}`,
        name: '',
        hasLecture: true,
        hasLab: false,
      },
    ]);
  }

  function cloneFromBatch(sourceBatchId: string) {
    const source = batches.find((b) => b.id === sourceBatchId);
    if (!source) return;
    setBatches((prev) =>
      prev.map((b) =>
        b.id === activeBatchId
          ? { ...b, assignments: { ...source.assignments } }
          : b
      )
    );
  }

  const activeBatch =
    batches.find((b) => b.id === activeBatchId) ?? batches[0];
  const activeDayCfg =
    dayTimings.find((d) => d.dayOfWeek === activeDay) ?? dayTimings[0];
  const daySlots = activeDayCfg
    ? generateDaySlots(
        activeDayCfg.startTime,
        activeDayCfg.endTime,
        activeDayCfg.hasLunch ? activeDayCfg.lunchStart : null,
        activeDayCfg.hasLunch ? activeDayCfg.lunchEnd : null
      )
    : [];

  function setBatchSlotSubject(slotOrder: number, subjectTempId: string) {
    if (!activeBatch) return;
    const key = `${activeDay}-${slotOrder}`;
    setBatches((prev) =>
      prev.map((b) => {
        if (b.id !== activeBatch.id) return b;
        const nextAssign = { ...b.assignments };
        if (!subjectTempId) {
          delete nextAssign[key];
        } else {
          const subj = subjects.find((s) => s.tempId === subjectTempId);
          nextAssign[key] = {
            subjectTempId,
            sessionType: subj?.hasLecture ? 'lecture' : 'lab',
          };
        }
        return { ...b, assignments: nextAssign };
      })
    );
  }

  function setBatchSlotType(
    index: number,
    sessionType: 'lecture' | 'lab'
  ) {
    if (!activeBatch) return;
    const slot = daySlots[index];
    if (!slot) return;
    const key = `${activeDay}-${slot.slotOrder}`;
    setBatches((prev) =>
      prev.map((b) => {
        if (b.id !== activeBatch.id) return b;
        const cur = b.assignments[key];
        if (!cur) return b;
        const nextAssign = {
          ...b.assignments,
          [key]: { ...cur, sessionType },
        };
        if (sessionType === 'lab' && daySlots[index + 1]) {
          delete nextAssign[`${activeDay}-${daySlots[index + 1].slotOrder}`];
        }
        return { ...b, assignments: nextAssign };
      })
    );
  }

  function loadTemplateIntoEditor(tpl: AdminTemplateRecord) {
    setCourse(tpl.course);
    setBranch(tpl.branch);
    setYear(tpl.year);
    setSemesterNumber(tpl.semester_number);
    setDivision(tpl.division);
    setWorkingDays(tpl.working_days);
    setSemesterEndDate(tpl.semester_end_date ?? '');
    setSubjects(
      tpl.subjects.length > 0
        ? tpl.subjects
        : [{ tempId: 'adm-subj-1', name: '', hasLecture: true, hasLab: false }]
    );
    setDayTimings(
      tpl.day_configs.length > 0
        ? tpl.day_configs.map((dc) => ({
            dayOfWeek: dc.dayOfWeek,
            startTime: dc.startTime,
            endTime: dc.endTime,
            hasLunch: Boolean(dc.lunchStart && dc.lunchEnd),
            lunchStart: dc.lunchStart ?? '12:45',
            lunchEnd: dc.lunchEnd ?? '13:30',
          }))
        : buildDefaultTimings(tpl.working_days)
    );
    setExamPeriods(
      EXAM_SLOTS.map((slot) => {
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

    const siblingTemplates = templates.filter(
      (t) =>
        t.course === tpl.course &&
        t.branch === tpl.branch &&
        t.year === tpl.year &&
        t.semester_number === tpl.semester_number &&
        t.division === tpl.division
    );

    const loadedBatches: BatchDraft[] = siblingTemplates.map((st, idx) => {
      const assignMap: BatchDraft['assignments'] = {};
      for (const s of st.slots) {
        assignMap[`${s.dayOfWeek}-${s.slotOrder}`] = {
          subjectTempId: s.subjectTempId,
          sessionType: s.sessionType,
        };
      }
      return {
        id: `loaded-${idx}-${st.batch}`,
        name: st.batch,
        assignments: assignMap,
      };
    });

    if (loadedBatches.length > 0) {
      setBatches(loadedBatches);
      setActiveBatchId(loadedBatches[0].id);
    }
    setStatusMsg({
      type: 'ok',
      text: `Loaded Division ${tpl.division} (${loadedBatches.length} batches) into the editor.`,
    });
  }

  function handleSaveDivision() {
    setStatusMsg(null);
    const validSubjects = subjects.filter((s) => s.name.trim().length > 0);
    if (validSubjects.length === 0) {
      setStatusMsg({ type: 'err', text: 'Add at least one named subject.' });
      return;
    }

    const builtBatches = batches.map((b) => {
      const builtSlots: SlotInput[] = [];
      for (let d = 1; d <= workingDays; d++) {
        const cfg = dayTimings.find((t) => t.dayOfWeek === d);
        if (!cfg) continue;
        const slotsForDay = generateDaySlots(
          cfg.startTime,
          cfg.endTime,
          cfg.hasLunch ? cfg.lunchStart : null,
          cfg.hasLunch ? cfg.lunchEnd : null
        );
        for (let i = 0; i < slotsForDay.length; i++) {
          const prev = slotsForDay[i - 1];
          const prevAssign = prev
            ? b.assignments[`${d}-${prev.slotOrder}`]
            : undefined;
          if (
            prevAssign?.sessionType === 'lab' &&
            prev.beforeLunch === slotsForDay[i].beforeLunch
          ) {
            continue;
          }
          const curSlot = slotsForDay[i];
          const assign = b.assignments[`${d}-${curSlot.slotOrder}`];
          if (!assign?.subjectTempId) continue;

          const endTime =
            assign.sessionType === 'lab' && slotsForDay[i + 1]
              ? slotsForDay[i + 1].endTime
              : curSlot.endTime;

          builtSlots.push({
            dayOfWeek: d,
            subjectTempId: assign.subjectTempId,
            sessionType: assign.sessionType,
            startTime: curSlot.startTime,
            endTime,
            slotOrder: curSlot.slotOrder,
          });
        }
      }
      return { batch: b.name.trim(), slots: builtSlots };
    });

    startTransition(async () => {
      const res = await saveAdminDivisionAction({
        course,
        branch,
        year,
        semesterNumber,
        division,
        workingDays,
        semesterEndDate: semesterEndDate || null,
        examPeriods,
        subjects: validSubjects,
        dayConfigs: dayTimings.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          lunchStart: d.hasLunch ? d.lunchStart : null,
          lunchEnd: d.hasLunch ? d.lunchEnd : null,
        })),
        batches: builtBatches,
        syncExistingUsers,
      });

      if (res.error) {
        setStatusMsg({ type: 'err', text: res.error });
      } else {
        setStatusMsg({
          type: 'ok',
          text: res.success ?? 'Division schedule saved.',
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="glass-card flex flex-col gap-5 rounded-2xl p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
            Division &amp; Batch Timetable Builder (All Departments)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Create divisions, configure batches, and assign schedules for any
            course &amp; department. Changes reflect immediately in Onboarding,
            Profile, and Schedule Setup.
          </p>
        </div>

        {/* Target Selection */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Course
            </label>
            <select
              value={course}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-2.5 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {COURSE_CATALOG.filter((c) => c.course !== 'Other').map((c) => (
                <option key={c.course} value={c.course}>
                  {c.course}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Branch / Department
            </label>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-2.5 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {availableBranches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Academic Year
            </label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-2.5 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {YEAR_OPTIONS.filter((y) => y !== 'Other').map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Semester (1–12)
            </label>
            <AdminStepper
              value={semesterNumber}
              min={1}
              max={12}
              ariaLabel="Semester Number"
              onChange={setSemesterNumber}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Division Name
            </label>
            <input
              type="text"
              maxLength={20}
              value={division}
              onChange={(e) => handleDivisionChange(e.target.value)}
              placeholder="e.g., A"
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Working Days, Optional Sem End Date & Batch Count */}
        <div className="grid gap-3 border-t border-slate-200/70 pt-4 sm:grid-cols-3 dark:border-zinc-800">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Working Days / Week (1–7)
            </label>
            <AdminStepper
              value={workingDays}
              min={1}
              max={7}
              ariaLabel="Working Days"
              onChange={handleWorkingDaysChange}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Number of Batches (1–8)
            </label>
            <AdminStepper
              value={batches.length}
              min={1}
              max={8}
              ariaLabel="Number of Batches"
              onChange={handleBatchCountChange}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Default Sem End Date (Optional)
            </label>
            <input
              type="date"
              value={semesterEndDate}
              onChange={(e) => setSemesterEndDate(e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 [color-scheme:light] sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:[color-scheme:dark]"
            />
          </div>
        </div>

        {/* Batch Names */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Batch Names
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {batches.map((b, idx) => (
              <input
                key={b.id}
                type="text"
                maxLength={20}
                value={b.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setBatches((prev) =>
                    prev.map((item) =>
                      item.id === b.id ? { ...item, name: val } : item
                    )
                  );
                }}
                placeholder={`Batch ${idx + 1}`}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-base font-medium text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            ))}
          </div>
        </div>

        {/* Subjects */}
        <div className="flex flex-col gap-2.5 border-t border-slate-200/70 pt-4 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Subjects (Shared Across Division)
            </h3>
            <button
              type="button"
              onClick={addSubject}
              className="rounded-xl border border-[#2563EB] px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:border-[#60EFFF] dark:text-[#60EFFF]"
            >
              + Add Subject
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {subjects.map((subj, idx) => (
              <div
                key={subj.tempId}
                className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white/75 p-3 dark:border-zinc-800 dark:bg-zinc-950/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    Subject #{idx + 1}
                  </span>
                  {subjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSubjects((prev) =>
                          prev.filter((s) => s.tempId !== subj.tempId)
                        )
                      }
                      className="rounded-lg px-2 py-0.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={subj.name}
                  onChange={(e) =>
                    setSubjects((prev) =>
                      prev.map((s) =>
                        s.tempId === subj.tempId
                          ? { ...s, name: e.target.value }
                          : s
                      )
                    )
                  }
                  placeholder="Subject name (e.g., DAA)"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
                    <input
                      type="checkbox"
                      checked={subj.hasLecture}
                      onChange={(e) =>
                        setSubjects((prev) =>
                          prev.map((s) =>
                            s.tempId === subj.tempId
                              ? { ...s, hasLecture: e.target.checked }
                              : s
                          )
                        )
                      }
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                    Lecture
                  </label>
                  <label className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
                    <input
                      type="checkbox"
                      checked={subj.hasLab}
                      onChange={(e) =>
                        setSubjects((prev) =>
                          prev.map((s) =>
                            s.tempId === subj.tempId
                              ? { ...s, hasLab: e.target.checked }
                              : s
                          )
                        )
                      }
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                    2-Hr Lab
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Timings */}
        <div className="flex flex-col gap-2.5 border-t border-slate-200/70 pt-4 dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Daily Timings &amp; Lunch
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {dayTimings.map((cfg) => (
              <div
                key={cfg.dayOfWeek}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/75 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/70"
              >
                <span className="font-semibold text-slate-900 dark:text-zinc-100">
                  {getDayName(cfg.dayOfWeek)}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="time"
                    value={cfg.startTime}
                    onChange={(e) =>
                      setDayTimings((prev) =>
                        prev.map((t) =>
                          t.dayOfWeek === cfg.dayOfWeek
                            ? { ...t, startTime: e.target.value }
                            : t
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                  />
                  <input
                    type="time"
                    value={cfg.endTime}
                    onChange={(e) =>
                      setDayTimings((prev) =>
                        prev.map((t) =>
                          t.dayOfWeek === cfg.dayOfWeek
                            ? { ...t, endTime: e.target.value }
                            : t
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cfg.hasLunch}
                    onChange={(e) =>
                      setDayTimings((prev) =>
                        prev.map((t) =>
                          t.dayOfWeek === cfg.dayOfWeek
                            ? { ...t, hasLunch: e.target.checked }
                            : t
                        )
                      )
                    }
                  />
                  <span>Lunch</span>
                  {cfg.hasLunch && (
                    <>
                      <input
                        type="time"
                        value={cfg.lunchStart}
                        onChange={(e) =>
                          setDayTimings((prev) =>
                            prev.map((t) =>
                              t.dayOfWeek === cfg.dayOfWeek
                                ? { ...t, lunchStart: e.target.value }
                                : t
                            )
                          )
                        }
                        className="w-24 rounded-lg border border-slate-300 bg-white px-1.5 py-0.5 [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                      />
                      <input
                        type="time"
                        value={cfg.lunchEnd}
                        onChange={(e) =>
                          setDayTimings((prev) =>
                            prev.map((t) =>
                              t.dayOfWeek === cfg.dayOfWeek
                                ? { ...t, lunchEnd: e.target.value }
                                : t
                            )
                          )
                        }
                        className="w-24 rounded-lg border border-slate-300 bg-white px-1.5 py-0.5 [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                      />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Optional Exam Dates */}
        <div className="flex flex-col gap-2.5 border-t border-slate-200/70 pt-4 dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Exam Dates (Optional)
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {examPeriods.map((ep) => (
              <div
                key={ep.examType}
                className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-white/75 p-3 dark:border-zinc-800 dark:bg-zinc-950/70"
              >
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  {ep.label}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={ep.startDate}
                    onChange={(e) =>
                      setExamPeriods((prev) =>
                        prev.map((p) =>
                          p.examType === ep.examType
                            ? { ...p, startDate: e.target.value }
                            : p
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                  />
                  <input
                    type="date"
                    value={ep.endDate}
                    onChange={(e) =>
                      setExamPeriods((prev) =>
                        prev.map((p) =>
                          p.examType === ep.examType
                            ? { ...p, endDate: e.target.value }
                            : p
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs [color-scheme:light] dark:border-zinc-700 dark:bg-zinc-900 dark:[color-scheme:dark]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Batch Slot Assignment */}
        <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Assign Weekly Slots per Batch
            </h3>
            {batches.length > 1 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) cloneFromBatch(e.target.value);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="">Clone slots from another batch...</option>
                {batches
                  .filter((b) => b.id !== activeBatch?.id)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      Copy from {b.name || 'Batch'}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Batch tabs */}
          <div className="flex flex-wrap gap-2">
            {batches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBatchId(b.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeBatch?.id === b.id
                    ? 'btn-corporate shadow-sm'
                    : 'border border-slate-300 bg-white text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                {b.name || 'Batch'}
              </button>
            ))}
          </div>

          {/* Day tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {Array.from({ length: workingDays }, (_, idx) => idx + 1).map(
              (d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setActiveDay(d)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeDay === d
                      ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {getDayName(d)}
                </button>
              )
            )}
          </div>

          {/* Slots */}
          <div className="flex flex-col gap-2">
            {daySlots.map((slot, index) => {
              const prev = daySlots[index - 1];
              const prevAssign = prev
                ? activeBatch?.assignments[`${activeDay}-${prev.slotOrder}`]
                : undefined;
              const occupiedByLab =
                prevAssign?.sessionType === 'lab' &&
                prev.beforeLunch === slot.beforeLunch;
              const assign =
                activeBatch?.assignments[`${activeDay}-${slot.slotOrder}`];
              const selectedSubj = subjects.find(
                (s) => s.tempId === assign?.subjectTempId
              );
              const nextSlot = daySlots[index + 1];
              const labAllowed =
                Boolean(nextSlot) && nextSlot.beforeLunch === slot.beforeLunch;

              if (occupiedByLab) {
                return (
                  <div
                    key={slot.slotOrder}
                    className="rounded-xl border border-dashed border-[#2563EB]/40 px-3 py-2 text-xs text-[#1E3A8A] dark:text-[#60EFFF]"
                  >
                    {formatTime12h(slot.startTime)} –{' '}
                    {formatTime12h(slot.endTime)} · Covered by 2-Hr Lab above
                  </div>
                );
              }

              return (
                <div
                  key={slot.slotOrder}
                  className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white/80 p-3 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950/70"
                >
                  <span className="text-xs font-semibold text-slate-800 sm:w-36 dark:text-zinc-200">
                    {formatTime12h(slot.startTime)} –{' '}
                    {formatTime12h(
                      assign?.sessionType === 'lab' && nextSlot
                        ? nextSlot.endTime
                        : slot.endTime
                    )}
                  </span>
                  <select
                    value={assign?.subjectTempId ?? ''}
                    onChange={(e) =>
                      setBatchSlotSubject(slot.slotOrder, e.target.value)
                    }
                    className="h-11 w-full flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-base sm:h-9 sm:min-w-[160px] sm:text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="">Free / Break</option>
                    {subjects
                      .filter((s) => s.name.trim())
                      .map((s) => (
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
                          onClick={() => setBatchSlotType(index, 'lecture')}
                          className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold sm:flex-none ${
                            assign?.sessionType === 'lecture'
                              ? 'btn-corporate'
                              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          Lecture
                        </button>
                      )}
                      {selectedSubj.hasLab && labAllowed && (
                        <button
                          type="button"
                          onClick={() => setBatchSlotType(index, 'lab')}
                          className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold sm:flex-none ${
                            assign?.sessionType === 'lab'
                              ? 'btn-corporate'
                              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          Lab (2h)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sync Option & Save */}
        <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={syncExistingUsers}
              onChange={(e) => setSyncExistingUsers(e.target.checked)}
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Sync schedule changes to existing matching students
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={handleSaveDivision}
            className="btn-corporate flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            {isPending && <ButtonSpinner />}
            {isPending
              ? 'Saving Division...'
              : `Save Division ${division || ''} (${batches.length} Batches)`}
          </button>
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-semibold ${
              statusMsg.type === 'ok' ? 'badge-present' : 'badge-absent'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* Existing Saved Templates */}
      <div className="glass-card flex flex-col gap-3 rounded-2xl p-5 sm:p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
          Published Division &amp; Batch Templates ({templates.length})
        </h3>
        {templates.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            No division templates published yet. Create one above.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/75 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {tpl.course} · {tpl.branch}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {tpl.year} (Sem {tpl.semester_number}) · Div {tpl.division} ·
                    Batch {tpl.batch} · {tpl.slots.length} slots
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadTemplateIntoEditor(tpl)}
                    className="rounded-lg border border-[#2563EB]/40 px-2.5 py-1 text-xs font-semibold text-[#2563EB] dark:text-[#60EFFF]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      startTransition(async () => {
                        await deleteAdminTemplateAction(tpl.id);
                      });
                    }}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-50 dark:text-[#F87171] dark:hover:bg-red-950/40"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
