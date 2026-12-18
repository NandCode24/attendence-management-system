import {
  DEFAULT_HOLIDAYS,
  getDayOfWeekFromISO,
  isDateInExamPeriods,
  type AttendanceSummary,
  type HolidayRow,
} from '@/lib/attendance';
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
    semester.end_date && semester.end_date >= todayISO
      ? semester.end_date
      : addDaysISO(todayISO, 120);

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

  // 1. Count today's UNMARKED classes (not yet marked present or absent, and not in exam/holiday)
  if (
    todayISO >= semester.start_date &&
    todayISO <= effectiveEndDate &&
    todayDow <= semester.working_days &&
    !holidays.has(todayISO) &&
    !activeExamLabel
  ) {
    const todaySlots = slotsByDay.get(todayDow) ?? [];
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
    let cursor = tomorrowISO;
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
      stat.conducted > 0 && stat.percentage < 75
        ? Math.max(0, Math.ceil(3 * stat.conducted - 4 * stat.attended))
        : 0;
    const canReach75BeforeSemEnd = neededNowFor75 <= totalRemainingUntilEnd;

    // Exact classes that can be missed right now while staying >= 75%
    const canMissNow =
      stat.conducted > 0 && stat.percentage >= 75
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
    (slotsByDay.get(dow) ?? []).map((s) => ({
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
    isTodayOffDay: todayDow > semester.working_days,
    activeExamLabel,
    tomorrowISO,
    tomorrowDayName: getDayName(tomorrowDow),
    isTomorrowHoliday: holidays.has(tomorrowISO),
    isTomorrowOffDay: tomorrowDow > semester.working_days,
    tomorrowExamLabel,
    todaySchedule: formatSlots(todayDow),
    tomorrowSchedule: formatSlots(tomorrowDow),
    overallAttended: summary.overallAttended,
    overallConducted: summary.overallConducted,
    overallPercentage: summary.overallPercentage,
    upcomingExams,
    components,
  };
}

const OFF_TOPIC_RE =
  /\b(dsa|leetcode|binary tree|linked list|dynamic programming|sorting|algorithm|codechef|codeforces|react code|write a program|python code|java code|c\+\+|weather|cricket|movie|recipe|politics|joke)\b/i;

export function generateDeterministicReply(
  userMessage: string,
  plan: BunkPlanContext
): string {
  const msg = userMessage.trim().toLowerCase();

  if (OFF_TOPIC_RE.test(msg)) {
    return "Hey bro, I'd love to help with that, but I'm strictly your BMS Attendance Assistant. I only handle your college timetable, attendance records, holidays, and 75% bunk planning. Drop any question about your lectures, labs, or next week's scene!";
  }

  // Filter by subject name & optionally lecture/lab
  const wantsLab = /\b(lab|labs|practical)\b/i.test(msg);
  const wantsLecture = /\b(lecture|lectures|theory)\b/i.test(msg);

  let matchedComponents = plan.components.filter((c) =>
    msg.includes(c.subjectName.toLowerCase())
  );
  if (matchedComponents.length > 0 && (wantsLab !== wantsLecture)) {
    matchedComponents = matchedComponents.filter((c) =>
      wantsLab ? c.sessionType === 'lab' : c.sessionType === 'lecture'
    );
  }

  // Tomorrow / Kal / Avtikale
  if (/\b(tomorrow|kal|avtikale|aavtikale)\b/i.test(msg)) {
    if (plan.isTomorrowOffDay) {
      return `Tomorrow (${plan.tomorrowDayName}, ${plan.tomorrowISO}) is an off-day in your schedule — no classes scheduled!`;
    }
    if (plan.isTomorrowHoliday) {
      return `Tomorrow (${plan.tomorrowDayName}, ${plan.tomorrowISO}) is a holiday, so no classes will count toward attendance.`;
    }
    const relevantTomorrow =
      matchedComponents.length > 0
        ? plan.tomorrowSchedule.filter((s) =>
            matchedComponents.some(
              (m) =>
                m.subjectName === s.subjectName &&
                m.sessionType === s.sessionType
            )
          )
        : plan.tomorrowSchedule;

    if (relevantTomorrow.length === 0) {
      return `You have no matching classes scheduled tomorrow (${plan.tomorrowDayName}, ${plan.tomorrowISO}).`;
    }

    const list = relevantTomorrow
      .map((s) => {
        const comp = plan.components.find(
          (c) =>
            c.subjectName === s.subjectName && c.sessionType === s.sessionType
        );
        const bunkNote = comp
          ? comp.canMissNow > 0
            ? `Safe to bunk (${comp.percentage}%, can miss ${comp.canMissNow} now)`
            : comp.conducted === 0
              ? `0/0 so far (${comp.maxBunkableInRemainingSemester} bunkable this semester)`
              : `Attend! Currently ${comp.percentage}%`
          : '';
        return `- ${s.subjectName} (${s.sessionType === 'lab' ? 'Lab' : 'Lecture'}, ${s.startTime} – ${s.endTime}): ${bunkNote}`;
      })
      .join('\n');
    return `Tomorrow (${plan.tomorrowDayName}, ${plan.tomorrowISO}) schedule:\n${list}`;
  }

  // Today / Aaj / Aaje
  if (/\b(today|aaj|aaje)\b/i.test(msg) && !/\bnext week\b/i.test(msg)) {
    if (plan.isTodayOffDay) {
      return `Today (${plan.todayDayName}) is an off-day — no classes scheduled!`;
    }
    if (plan.isTodayHoliday) {
      return `Today (${plan.todayDayName}) is a holiday — no attendance is counted today.`;
    }
    const list = plan.todaySchedule
      .map(
        (s) =>
          `- ${s.subjectName} (${s.sessionType === 'lab' ? 'Lab' : 'Lecture'}): ${s.startTime} – ${s.endTime}`
      )
      .join('\n');
    return `Today (${plan.todayDayName}) schedule:\n${list || 'No classes scheduled.'}\n\nOverall attendance: ${plan.overallPercentage}% (${plan.overallAttended}/${plan.overallConducted}).`;
  }

  const targetList =
    matchedComponents.length > 0 ? matchedComponents : plan.components;

  // Next week / bunking
  if (
    /\b(next week|agle hafte|aavta|bunk|miss|skip|ketla|kitne|bharva)\b/i.test(
      msg
    )
  ) {
    const lines = targetList.map((c) => {
      const label = `${c.subjectName} (${c.sessionType === 'lab' ? 'Lab' : 'Lecture'})`;
      if (c.nextWeekCount === 0) {
        return `- ${label}: Currently ${c.percentage}% (${c.attended}/${c.conducted}). You have 0 classes next week. Across the remaining semester (${c.totalRemainingUntilEnd} classes left), you can bunk up to ${c.maxBunkableInRemainingSemester} class(es) and still stay >=75%.`;
      }
      const feasibility = c.canBunkNextWeekFeasible
        ? `Feasible before ${plan.endDate ?? 'semester end'} (${c.totalRemainingUntilEnd - c.nextWeekCount} other classes remain).`
        : `Not enough classes remain (${c.totalRemainingUntilEnd - c.nextWeekCount} left) to recover to 75% if you bunk all of next week.`;
      return `- ${label}: Currently ${c.percentage}% (${c.attended}/${c.conducted}). Next week has ${c.nextWeekCount} class(es); skipping them drops you to ${c.ifBunkNextWeekPct}%. To stay >=75%, you must attend ${c.neededToAttendToBunkNextWeek} other class(es). ${feasibility}`;
    });
    return `Bunk & Attendance Calculation (${plan.startDate} to ${plan.endDate ?? 'semester end'}):\n${lines.join('\n')}`;
  }

  // Default summary
  const lines = targetList.map((c) => {
    const label = `${c.subjectName} (${c.sessionType === 'lab' ? 'Lab' : 'Lecture'})`;
    const advice =
      c.neededNowFor75 > 0
        ? `attend next ${c.neededNowFor75} to reach 75%`
        : c.conducted === 0
          ? `0/0 conducted yet (${c.totalRemainingUntilEnd} scheduled, can bunk ${c.maxBunkableInRemainingSemester})`
          : `can miss ${c.canMissNow} now (${c.maxBunkableInRemainingSemester} bunkable in remaining semester)`;
    return `- ${label}: ${c.percentage}% (${c.attended}/${c.conducted}) — ${advice}`;
  });

  return `Overall Attendance: ${plan.overallPercentage}% (${plan.overallAttended}/${plan.overallConducted}).\n\nSubject Breakdown:\n${lines.join('\n')}`;
}
