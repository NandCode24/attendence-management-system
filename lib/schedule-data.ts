import { cache } from 'react';
import { sql } from '@/lib/db';

export interface SemesterRecord {
  id: string;
  user_id: string;
  name: string;
  working_days: number;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
}

export interface SubjectRecord {
  id: string;
  semester_id: string;
  name: string;
  has_lecture: boolean;
  has_lab: boolean;
}

export interface DayConfigRecord {
  id: string;
  semester_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  lunch_start: string | null;
  lunch_end: string | null;
}

export interface ScheduleSlotRecord {
  id: string;
  semester_id: string;
  subject_id: string;
  subject_name: string;
  day_of_week: number;
  session_type: 'lecture' | 'lab';
  start_time: string;
  end_time: string;
  slot_order: number;
}

export type ExamType = 'sessional_1' | 'sessional_2' | 'sessional_3' | 'end_sem';

export interface ExamPeriodRecord {
  id: string;
  semester_id: string;
  exam_type: ExamType;
  label: string;
  start_date: string;
  end_date: string;
}

export const getActiveSchedule = cache(async (userId: string) => {
  const semesters = await sql`
    SELECT
      id,
      user_id,
      name,
      working_days,
      start_date::text AS start_date,
      end_date::text AS end_date,
      is_active
    FROM semesters
    WHERE user_id = ${userId} AND is_active = true
    ORDER BY created_at DESC
    LIMIT 1
  `;

  const semester = (semesters[0] as SemesterRecord | undefined) ?? null;
  if (!semester) {
    return {
      semester: null,
      subjects: [] as SubjectRecord[],
      dayConfigs: [] as DayConfigRecord[],
      slots: [] as ScheduleSlotRecord[],
      examPeriods: [] as ExamPeriodRecord[],
    };
  }

  const [subjects, dayConfigs, slots, examPeriods] = await Promise.all([
    sql`
      SELECT id, semester_id, name, has_lecture, has_lab
      FROM subjects
      WHERE semester_id = ${semester.id}
      ORDER BY created_at ASC
    `,
    sql`
      SELECT id, semester_id, day_of_week, start_time, end_time, lunch_start, lunch_end
      FROM day_configs
      WHERE semester_id = ${semester.id}
      ORDER BY day_of_week ASC
    `,
    sql`
      SELECT
        ss.id,
        ss.semester_id,
        ss.subject_id,
        s.name AS subject_name,
        ss.day_of_week,
        ss.session_type,
        ss.start_time,
        ss.end_time,
        ss.slot_order
      FROM schedule_slots ss
      JOIN subjects s ON s.id = ss.subject_id
      WHERE ss.semester_id = ${semester.id}
      ORDER BY ss.day_of_week ASC, ss.slot_order ASC
    `,
    sql`
      SELECT
        id,
        semester_id,
        exam_type,
        label,
        start_date::text AS start_date,
        end_date::text AS end_date
      FROM exam_periods
      WHERE semester_id = ${semester.id}
      ORDER BY start_date ASC
    `,
  ]);

  return {
    semester,
    subjects: subjects as SubjectRecord[],
    dayConfigs: dayConfigs as DayConfigRecord[],
    slots: slots as ScheduleSlotRecord[],
    examPeriods: examPeriods as ExamPeriodRecord[],
  };
});
