'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';
import { getActiveSchedule } from '@/lib/schedule-data';
import { DEFAULT_HOLIDAYS, getDayOfWeekFromISO, isDateInExamPeriods } from '@/lib/attendance';
import { getTodayISTDateISO } from '@/lib/time-slots';
import { checkTime } from '@/lib/extra-lectures';

function refresh() {
  for (const path of ['/', '/dashboard', '/assistant']) revalidatePath(path);
  return { error: '' };
}

export async function addExtraLecture(semesterId: string, date: string,
  subjectId: string, start: string, end: string) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return { error: 'Sign in again.' };
  const { semester, subjects, slots, examPeriods } = await getActiveSchedule(session.user.id);
  if (!semester || semester.id !== semesterId ||
      !subjects.some(s => s.id === subjectId && s.has_lecture))
    return { error: 'Select a lecture subject from your active semester.' };
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0,10) !== date || date < semester.start_date ||
      date > getTodayISTDateISO() || (semester.end_date && date > semester.end_date) ||
      DEFAULT_HOLIDAYS[date] || isDateInExamPeriods(date, examPeriods))
    return { error: 'Choose a valid semester date outside holidays and exams.' };
  const dow = getDayOfWeekFromISO(date);
  const error = checkTime(start, end, slots.filter(s =>
    dow <= semester.working_days && s.day_of_week === dow));
  if (error) return { error };
  const result = await sql`
    INSERT INTO extra_lectures (semester_id, subject_id, lecture_date, start_time, end_time)
    SELECT s.semester_id, s.id, ${date}::date, ${start}::time, ${end}::time
    FROM subjects s WHERE s.id = ${subjectId} AND s.semester_id = ${semesterId}
    AND NOT EXISTS (SELECT 1 FROM holidays WHERE semester_id = ${semesterId}
      AND holiday_date = ${date}::date)
    AND NOT EXISTS (SELECT 1 FROM extra_lectures WHERE semester_id = ${semesterId}
      AND lecture_date = ${date}::date AND start_time < ${end}::time AND end_time > ${start}::time)
    ON CONFLICT DO NOTHING RETURNING id`;
  if (!result.length) return { error: 'This time is already taken or the date is a holiday.' };
  return refresh();
}

export async function removeExtraLecture(semesterId: string, id: string) {
  const { data: session } = await auth.getSession();
  if (!session?.user || !id.startsWith('extra:')) return { error: 'Invalid request.' };
  const result = await sql`
    DELETE FROM extra_lectures WHERE id = ${id.slice(6)} AND semester_id = ${semesterId}
      AND semester_id IN (SELECT id FROM semesters WHERE user_id = ${session.user.id} AND is_active = true)
    RETURNING id`;
  if (!result.length) return { error: 'Lecture no longer available. Refresh the page.' };
  return refresh();
}
