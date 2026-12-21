import type { ExtraLecture } from './extra-lectures';
import { sql } from '@/lib/db';
import type {
  ScheduleSlotRecord,
  SemesterRecord,
  SubjectRecord,
} from '@/lib/schedule-data';

export const DEFAULT_HOLIDAYS: Record<string, string> = {
  '2026-12-25': 'Christmas Day',
};

export interface AttendanceRecordRow {
  slot_id: string;
  attendance_date: string;
  status: 'present' | 'absent';
}

export interface HolidayRow {
  holiday_date: string;
}

export interface ComponentAttendanceStat {
  key: string; // `${subjectId}-${sessionType}`
  subjectId: string;
  subjectName: string;
  sessionType: 'lecture' | 'lab';
  attended: number;
  conducted: number;
  percentage: number;
  alertLevel: 'safe' | 'warning' | 'critical';
}

export interface AttendanceSummary {
  extraLectures: ExtraLecture[];
  overallAttended: number;
  overallConducted: number;
  overallPercentage: number;
  componentStats: ComponentAttendanceStat[];
  notifications: ComponentAttendanceStat[];
  todayRecordsMap: Record<string, 'present' | 'absent'>;
  allRecordsByDate: Record<string, Record<string, 'present' | 'absent'>>;
  holidayDates: string[];
  isTodayHoliday: boolean;
  defaultHolidayName: string | null;
  activeExamLabel: string | null;
}

export function isDateInExamPeriods(
  dateISO: string,
  examPeriods: Array<{ label: string; start_date: string; end_date: string }>
): string | null {
  for (const ep of examPeriods) {
    if (dateISO >= ep.start_date && dateISO <= ep.end_date) {
      return ep.label;
    }
  }
  return null;
}

export function getDayOfWeekFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const jsDay = dt.getUTCDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export async function getAttendanceData(
  semester: SemesterRecord,
  subjects: SubjectRecord[],
  slots: ScheduleSlotRecord[],
  todayISO: string,
  preloadedExamPeriods?: Array<{
    label: string;
    start_date: string;
    end_date: string;
  }>,
  selectedDateISO: string = todayISO
): Promise<AttendanceSummary> {
  const [attendanceRows, holidayRows, examRows, extraRows] = await Promise.all([
    sql`
      SELECT slot_id, attendance_date::text AS attendance_date, status
      FROM attendance_records
      WHERE semester_id = ${semester.id}
    `,
    sql`
      SELECT holiday_date::text AS holiday_date
      FROM holidays
      WHERE semester_id = ${semester.id}
    `,
    preloadedExamPeriods
      ? Promise.resolve(preloadedExamPeriods)
      : sql`
          SELECT label, start_date::text AS start_date, end_date::text AS end_date
          FROM exam_periods
          WHERE semester_id = ${semester.id}
        `,
    sql`
      SELECT 'extra:' || e.id AS id, e.semester_id, e.subject_id, s.name AS subject_name,
        e.lecture_date::text AS lecture_date, e.start_time, e.end_time, e.attended,
        'lecture' AS session_type, 0 AS slot_order,
        EXTRACT(ISODOW FROM e.lecture_date)::int AS day_of_week
      FROM extra_lectures e JOIN subjects s ON s.id = e.subject_id
      WHERE e.semester_id = ${semester.id}
    `,
  ]);

  const extraLectures = extraRows as ExtraLecture[];
  const extrasByDate = new Map<string, ExtraLecture[]>();
  for (const extra of extraLectures) {
    const day = extrasByDate.get(extra.lecture_date) ?? [];
    day.push(extra);
    extrasByDate.set(extra.lecture_date, day);
    if (extra.attended) attendanceRows.push({
      slot_id: extra.id, attendance_date: extra.lecture_date, status: 'present',
    });
  }
  const records = attendanceRows as AttendanceRecordRow[];
  const examPeriods = examRows as Array<{
    label: string;
    start_date: string;
    end_date: string;
  }>;
  const holidays = new Set<string>([
    ...Object.keys(DEFAULT_HOLIDAYS),
    ...(holidayRows as HolidayRow[]).map((h) => h.holiday_date),
  ]);

  // Map `${slot_id}|${date}` -> status and `date -> slot_id -> status`
  const recordLookup = new Map<string, 'present' | 'absent'>();
  const todayRecordsMap: Record<string, 'present' | 'absent'> = {};
  const allRecordsByDate: Record<string, Record<string, 'present' | 'absent'>> =
    {};

  for (const r of records) {
    recordLookup.set(`${r.slot_id}|${r.attendance_date}`, r.status);
    if (!allRecordsByDate[r.attendance_date]) {
      allRecordsByDate[r.attendance_date] = {};
    }
    allRecordsByDate[r.attendance_date][r.slot_id] = r.status;
    if (r.attendance_date === selectedDateISO) {
      todayRecordsMap[r.slot_id] = r.status;
    }
  }

  // Initialize counters for every subject component that exists
  const statsMap = new Map<string, { attended: number; conducted: number }>();
  for (const subj of subjects) {
    if (subj.has_lecture) {
      statsMap.set(`${subj.id}-lecture`, { attended: 0, conducted: 0 });
    }
    if (subj.has_lab) {
      statsMap.set(`${subj.id}-lab`, { attended: 0, conducted: 0 });
    }
  }

  // Group slots by day_of_week
  const slotsByDay = new Map<number, ScheduleSlotRecord[]>();
  for (const s of slots) {
    const arr = slotsByDay.get(s.day_of_week) ?? [];
    arr.push(s);
    slotsByDay.set(s.day_of_week, arr);
  }

  // Iterate from semester.start_date up to min(todayISO, semester.end_date)
  const effectiveEnd =
    semester.end_date && semester.end_date < todayISO
      ? semester.end_date
      : todayISO;

  if (semester.start_date <= effectiveEnd) {
    let cursor = semester.start_date;
    let guard = 0;
    while (cursor <= effectiveEnd && guard < 400) {
      guard++;
      const dow = getDayOfWeekFromISO(cursor);
      const isWorkingDay = dow <= semester.working_days;
      const isHoliday = holidays.has(cursor);
      const isExamDay = Boolean(isDateInExamPeriods(cursor, examPeriods));

      if (!isHoliday && !isExamDay) {
        const daySlots = [...(isWorkingDay ? slotsByDay.get(dow) ?? [] : []),
          ...(extrasByDate.get(cursor) ?? [])];
        for (const slot of daySlots) {
          const key = `${slot.subject_id}-${slot.session_type}`;
          const bucket = statsMap.get(key) ?? { attended: 0, conducted: 0 };
          const status = recordLookup.get(`${slot.id}|${cursor}`);

          if (cursor < todayISO) {
            // Past date: unchecked or absent => absent
            bucket.conducted += 1;
            if (status === 'present') {
              bucket.attended += 1;
            }
          } else {
            // Today: count if explicitly marked present or absent;
            // unchecked today is pending until date changes
            if (status === 'present') {
              bucket.conducted += 1;
              bucket.attended += 1;
            } else if (status === 'absent') {
              bucket.conducted += 1;
            }
          }
          statsMap.set(key, bucket);
        }
      }

      cursor = addDaysISO(cursor, 1);
    }
  }

  const componentStats: ComponentAttendanceStat[] = [];
  let overallAttended = 0;
  let overallConducted = 0;

  for (const subj of subjects) {
    const types: ('lecture' | 'lab')[] = [];
    if (subj.has_lecture) types.push('lecture');
    if (subj.has_lab) types.push('lab');

    for (const sessionType of types) {
      const key = `${subj.id}-${sessionType}`;
      const bucket = statsMap.get(key) ?? { attended: 0, conducted: 0 };
      const percentage =
        bucket.conducted > 0
          ? Math.round((bucket.attended / bucket.conducted) * 1000) / 10
          : 0;

      let alertLevel: 'safe' | 'warning' | 'critical' = 'safe';
      if (bucket.conducted > 0) {
        if (percentage < 75) {
          alertLevel = 'critical';
        } else if (percentage < 80) {
          alertLevel = 'warning';
        }
      }

      overallAttended += bucket.attended;
      overallConducted += bucket.conducted;

      componentStats.push({
        key,
        subjectId: subj.id,
        subjectName: subj.name,
        sessionType,
        attended: bucket.attended,
        conducted: bucket.conducted,
        percentage,
        alertLevel,
      });
    }
  }

  const overallPercentage =
    overallConducted > 0
      ? Math.round((overallAttended / overallConducted) * 1000) / 10
      : 0;

  const notifications = componentStats.filter(
    (c) => c.alertLevel === 'critical' || c.alertLevel === 'warning'
  );

  return {
    extraLectures,
    overallAttended,
    overallConducted,
    overallPercentage,
    componentStats,
    notifications,
    todayRecordsMap,
    allRecordsByDate,
    holidayDates: Array.from(holidays),
    isTodayHoliday: holidays.has(selectedDateISO),
    defaultHolidayName: DEFAULT_HOLIDAYS[selectedDateISO] ?? null,
    activeExamLabel: isDateInExamPeriods(selectedDateISO, examPeriods),
  };
}
