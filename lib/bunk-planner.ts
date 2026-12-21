import {
  DEFAULT_HOLIDAYS,
  getDayOfWeekFromISO,
  isDateInExamPeriods,
  type AttendanceSummary,
  type HolidayRow,
} from '@/lib/attendance';
import { slotsOnDate } from './extra-lectures';
import { sql } from '@/lib/db';
import type {
  ScheduleSlotRecord,
  SemesterRecord,
} from '@/lib/schedule-data';
import { formatTime12h, getDayName } from '@/lib/time-slots';

export interface ComponentPlan {
  subjectName: string;
  sessionType: 'lecture' | 'lab';
  attended: number;
  conducted: number;
  percentage: number;
  status: 'safe' | 'warning' | 'critical';
  todayRemainingCount: number;
  thisWeekRemainingCount: number;
  nextWeekCount: number;
  totalRemainingUntilEnd: number;
  neededNowFor75: number;
  canReach75BeforeSemEnd: boolean;
  canMissNow: number;
  isInitialPhase: boolean;
  ifBunk1NextClassPct: number;
  neededAfterBunk1ToRecover75: number;
  ifBunkNextWeekPct: number;
  ifAttendThisWeekThenBunkNextWeekPct: number;
  neededToAttendToBunkNextWeek: number;
  classesRemainingAfterNextWeek: number;
  canBunkNextWeekFeasible: boolean;
  maxBunkableInRemainingSemester: number;
  maxAchievableEndPct: number;
  scheduledDays: string[];
}

export interface UpcomingDaySlot {
  subjectName: string;
  sessionType: 'lecture' | 'lab';
  extra: boolean;
  present: boolean;
  startTime: string;
  endTime: string;
}

export interface UpcomingExamMilestone {
  label: string;
  startDate: string;
  endDate: string;
  classesBeforeExam: Record<string, number>;
}

export interface BunkPlanContext {
  semesterName: string;
  startDate: string;
  endDate: string | null;
  workingDays: number;
  todayISO: string;
  todayDayName: string;
  isTodayHoliday: boolean;
  isTodayOffDay: boolean;
  activeExamLabel: string | null;
  tomorrowISO: string;
  tomorrowDayName: string;
  isTomorrowHoliday: boolean;
  isTomorrowOffDay: boolean;
  tomorrowExamLabel: string | null;
  todaySchedule: UpcomingDaySlot[];
  tomorrowSchedule: UpcomingDaySlot[];
  overallAttended: number;
  overallConducted: number;
  overallPercentage: number;
  upcomingExams: UpcomingExamMilestone[];
  components: ComponentPlan[];
}

function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function roundPct(attended: number, conducted: number): number {
  if (conducted <= 0) return 0;
  return Math.round((attended / conducted) * 1000) / 10;
}

export async function buildBunkPlan(
  semester: SemesterRecord,
  slots: ScheduleSlotRecord[],
  summary: AttendanceSummary,
  todayISO: string
): Promise<BunkPlanContext> {
  const [holidayRows, examRows] = await Promise.all([
    sql`
      SELECT holiday_date::text AS holiday_date
      FROM holidays
      WHERE semester_id = ${semester.id}
    `,
    sql`
      SELECT label, start_date::text AS start_date, end_date::text AS end_date
      FROM exam_periods
      WHERE semester_id = ${semester.id}
      ORDER BY start_date ASC
    `,
  ]);

  const examPeriods = examRows as Array<{
    label: string;
    start_date: string;
    end_date: string;
  }>;

  const holidays = new Set<string>([
    ...Object.keys(DEFAULT_HOLIDAYS),
    ...(holidayRows as HolidayRow[]).map((h) => h.holiday_date),
  ]);

  const slotsByDay = new Map<number, ScheduleSlotRecord[]>();
  const daysByComponent = new Map<string, Set<string>>();

  for (const s of slots) {
    const arr = slotsByDay.get(s.day_of_week) ?? [];
    arr.push(s);
    slotsByDay.set(s.day_of_week, arr);

    const key = `${s.subject_id}-${s.session_type}`;
    const daySet = daysByComponent.get(key) ?? new Set<string>();
    daySet.add(getDayName(s.day_of_week));
    daysByComponent.set(key, daySet);
  }

  const todayDow = getDayOfWeekFromISO(todayISO);
  const tomorrowISO = addDaysISO(todayISO, 1);
  const tomorrowDow = getDayOfWeekFromISO(tomorrowISO);

  // Next week: Monday..Sunday
  const daysUntilNextMonday = 8 - todayDow; // 1..7
  const nextWeekStart = addDaysISO(todayISO, daysUntilNextMonday);
  const nextWeekEnd = addDaysISO(nextWeekStart, 6);
  const thisWeekEnd = addDaysISO(nextWeekStart, -1);

  // Effective upper bound is semester.end_date (or +120 days if not set)
  const effectiveEndDate =
    semester.end_date ?? addDaysISO(todayISO, 120);

  const todayRemainingCounts = new Map<string, number>();
  const thisWeekCounts = new Map<string, number>();
  const nextWeekCounts = new Map<string, number>();
  const totalRemainingCounts = new Map<string, number>();

  const upcomingExamDefs = examPeriods.filter(
    (ep) => ep.end_date >= todayISO
  );
  const examBeforeCounts = upcomingExamDefs.map(() => new Map<string, number>());

  const activeExamLabel = isDateInExamPeriods(todayISO, examPeriods);
  const tomorrowExamLabel = isDateInExamPeriods(tomorrowISO, examPeriods);

  const todaySlots = slotsOnDate(slots, summary.extraLectures, todayISO, todayDow, semester.working_days);

  // 1. Count today's UNMARKED classes (not yet marked present or absent, and not in exam/holiday)
  if (
    todayISO >= semester.start_date &&
    todayISO <= effectiveEndDate &&
    !holidays.has(todayISO) &&
    !activeExamLabel
  ) {
    for (const slot of todaySlots) {
      if (!summary.todayRecordsMap[slot.id]) {
        const key = `${slot.subject_id}-${slot.session_type}`;
        const labelKey = `${slot.subject_name} (${slot.session_type})`;
        todayRemainingCounts.set(key, (todayRemainingCounts.get(key) ?? 0) + 1);
        thisWeekCounts.set(key, (thisWeekCounts.get(key) ?? 0) + 1);
        totalRemainingCounts.set(key, (totalRemainingCounts.get(key) ?? 0) + 1);

        upcomingExamDefs.forEach((ep, idx) => {
          if (todayISO < ep.start_date) {
            examBeforeCounts[idx].set(
              labelKey,
              (examBeforeCounts[idx].get(labelKey) ?? 0) + 1
            );
          }
        });
      }
    }
  }

  // 2. Count tomorrow through effectiveEndDate (excluding holidays & exam periods)
  if (tomorrowISO <= effectiveEndDate) {
    let cursor = tomorrowISO < semester.start_date ? semester.start_date : tomorrowISO;
    let guard = 0;
    while (cursor <= effectiveEndDate && guard < 365) {
      guard++;
      const dow = getDayOfWeekFromISO(cursor);
      const isExamDay = Boolean(isDateInExamPeriods(cursor, examPeriods));
      if (dow <= semester.working_days && !holidays.has(cursor) && !isExamDay) {
        const daySlots = slotsByDay.get(dow) ?? [];
        for (const slot of daySlots) {
          const key = `${slot.subject_id}-${slot.session_type}`;
          const labelKey = `${slot.subject_name} (${slot.session_type})`;
          totalRemainingCounts.set(
            key,
            (totalRemainingCounts.get(key) ?? 0) + 1
          );
          if (cursor <= thisWeekEnd) {
            thisWeekCounts.set(key, (thisWeekCounts.get(key) ?? 0) + 1);
          } else if (cursor >= nextWeekStart && cursor <= nextWeekEnd) {
            nextWeekCounts.set(key, (nextWeekCounts.get(key) ?? 0) + 1);
          }

          upcomingExamDefs.forEach((ep, idx) => {
            if (cursor < ep.start_date) {
              examBeforeCounts[idx].set(
                labelKey,
                (examBeforeCounts[idx].get(labelKey) ?? 0) + 1
              );
            }
          });
        }
      }
      cursor = addDaysISO(cursor, 1);
    }
  }

  const upcomingExams: UpcomingExamMilestone[] = upcomingExamDefs.map(
    (ep, idx) => ({
      label: ep.label,
      startDate: ep.start_date,
      endDate: ep.end_date,
      classesBeforeExam: Object.fromEntries(examBeforeCounts[idx].entries()),
    })
  );

  const components: ComponentPlan[] = summary.componentStats.map((stat) => {
    const todayRemainingCount = todayRemainingCounts.get(stat.key) ?? 0;
    const thisWeekRemainingCount = thisWeekCounts.get(stat.key) ?? 0;
    const nextWeekCount = nextWeekCounts.get(stat.key) ?? 0;
    const totalRemainingUntilEnd = totalRemainingCounts.get(stat.key) ?? 0;

    // Exact classes needed right now to reach 75% (when currently < 75%)
    const neededNowFor75 =
      stat.conducted > 0 && 4 * stat.attended < 3 * stat.conducted
        ? Math.max(0, Math.ceil(3 * stat.conducted - 4 * stat.attended))
        : 0;
    const canReach75BeforeSemEnd = neededNowFor75 <= totalRemainingUntilEnd;

    // Exact classes that can be missed right now while staying >= 75%
    const canMissNow =
      stat.conducted > 0 && 4 * stat.attended >= 3 * stat.conducted
        ? Math.max(0, Math.floor((4 * stat.attended - 3 * stat.conducted) / 3))
        : 0;

    const isInitialPhase = stat.conducted <= 4;
    const ifBunk1NextClassPct = roundPct(stat.attended, stat.conducted + 1);
    const neededAfterBunk1ToRecover75 = Math.max(
      0,
      Math.ceil(3 * (stat.conducted + 1) - 4 * stat.attended)
    );

    // Exact % if student bunks ALL nextWeekCount classes (from current state)
    const afterNextWeekConducted = stat.conducted + nextWeekCount;
    const ifBunkNextWeekPct = roundPct(stat.attended, afterNextWeekConducted);

    // Exact % if student attends all remaining classes THIS week, THEN bunks ALL next week
    const afterThisAndNextConducted =
      stat.conducted + thisWeekRemainingCount + nextWeekCount;
    const afterThisAndNextAttended = stat.attended + thisWeekRemainingCount;
    const ifAttendThisWeekThenBunkNextWeekPct = roundPct(
      afterThisAndNextAttended,
      afterThisAndNextConducted
    );

    // Total future classes needed (outside next week) so that:
    // (attended + K) / (conducted + nextWeekCount + K) >= 0.75
    // => K >= 3 * (conducted + nextWeekCount) - 4 * attended
    const neededToAttendToBunkNextWeek = Math.max(
      0,
      Math.ceil(3 * afterNextWeekConducted - 4 * stat.attended)
    );
    const classesRemainingAfterNextWeek = Math.max(
      0,
      totalRemainingUntilEnd - thisWeekRemainingCount - nextWeekCount
    );
    const remainingOtherThanNextWeek = Math.max(
      0,
      totalRemainingUntilEnd - nextWeekCount
    );
    const canBunkNextWeekFeasible =
      neededToAttendToBunkNextWeek <= remainingOtherThanNextWeek;

    // Max bunkable across the entire remaining semester (from today through end_date)
    const totalSemesterConducted = stat.conducted + totalRemainingUntilEnd;
    const minRequiredTotal = Math.ceil(0.75 * totalSemesterConducted);
    const maxAchievableTotal = stat.attended + totalRemainingUntilEnd;
    const maxBunkableInRemainingSemester = Math.max(
      0,
      maxAchievableTotal - minRequiredTotal
    );
    const maxAchievableEndPct = roundPct(
      maxAchievableTotal,
      totalSemesterConducted
    );

    const scheduledDays = Array.from(daysByComponent.get(stat.key) ?? []);

    return {
      subjectName: stat.subjectName,
      sessionType: stat.sessionType,
      attended: stat.attended,
      conducted: stat.conducted,
      percentage: stat.percentage,
      status: stat.alertLevel,
      todayRemainingCount,
      thisWeekRemainingCount,
      nextWeekCount,
      totalRemainingUntilEnd,
      neededNowFor75,
      canReach75BeforeSemEnd,
      canMissNow,
      isInitialPhase,
      ifBunk1NextClassPct,
      neededAfterBunk1ToRecover75,
      ifBunkNextWeekPct,
      ifAttendThisWeekThenBunkNextWeekPct,
      neededToAttendToBunkNextWeek,
      classesRemainingAfterNextWeek,
      canBunkNextWeekFeasible,
      maxBunkableInRemainingSemester,
      maxAchievableEndPct,
      scheduledDays,
    };
  });

  const formatSlots = (dow: number): UpcomingDaySlot[] =>
    (dow === todayDow ? todaySlots : slotsByDay.get(dow) ?? []).map((s) => ({
      extra: s.id.startsWith('extra:'),
      present: dow === todayDow && summary.todayRecordsMap[s.id] === 'present',
      subjectName: s.subject_name,
      sessionType: s.session_type,
      startTime: formatTime12h(s.start_time),
      endTime: formatTime12h(s.end_time),
    }));

  return {
    semesterName: semester.name,
    startDate: semester.start_date,
    endDate: semester.end_date,
    workingDays: semester.working_days,
    todayISO,
    todayDayName: getDayName(todayDow),
    isTodayHoliday: holidays.has(todayISO),
    isTodayOffDay: todayDow > semester.working_days && !todaySlots.length,
    activeExamLabel,
    tomorrowISO,
    tomorrowDayName: getDayName(tomorrowDow),
    isTomorrowHoliday: holidays.has(tomorrowISO),
    isTomorrowOffDay: tomorrowDow > semester.working_days,
    tomorrowExamLabel,
    todaySchedule: todayISO >= semester.start_date && todayISO <= effectiveEndDate && !activeExamLabel && !holidays.has(todayISO) ? formatSlots(todayDow) : [],
    tomorrowSchedule: tomorrowISO >= semester.start_date && tomorrowISO <= effectiveEndDate && tomorrowDow <= semester.working_days && !tomorrowExamLabel && !holidays.has(tomorrowISO) ? formatSlots(tomorrowDow) : [],
    overallAttended: summary.overallAttended,
    overallConducted: summary.overallConducted,
    overallPercentage: summary.overallPercentage,
    upcomingExams,
    components,
  };
}
