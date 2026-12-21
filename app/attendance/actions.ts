'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';
import { getTodayISTDateISO } from '@/lib/time-slots';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function verifyOwnedSemesterAndDate(
  semesterId: string,
  userId: string,
  targetDate: string
): Promise<{ error?: string }> {
  if (!DATE_RE.test(targetDate)) {
    return { error: 'Invalid date' };
  }
  const semRows = (await sql`
    SELECT id, start_date::text AS start_date, end_date::text AS end_date
    FROM semesters
    WHERE id = ${semesterId} AND user_id = ${userId}
    LIMIT 1
  `) as { id: string; start_date: string; end_date: string | null }[];
  if (semRows.length === 0) {
    return { error: 'Forbidden' };
  }
  const todayISO = getTodayISTDateISO();
  const { start_date, end_date } = semRows[0];
  if (targetDate < start_date || targetDate > todayISO || (end_date && targetDate > end_date)) {
    return {
      error:
        'Choose a date within your semester, up to and including today.',
    };
  }
  return {};
}

export interface AttendanceUpdateItem {
  slotId: string;
  attended: boolean;
}

export async function saveBatchAttendanceAction(
  semesterId: string,
  attendanceDate: string,
  updates: AttendanceUpdateItem[]
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'Unauthorized' };
  }

  const check = await verifyOwnedSemesterAndDate(
    semesterId,
    session.user.id,
    attendanceDate
  );
  if (check.error) {
    return { error: check.error };
  }

  for (const item of updates) {
    if (item.slotId.startsWith('extra:')) {
      await sql`
        UPDATE extra_lectures SET attended = ${item.attended}
        WHERE id = ${item.slotId.slice(6)} AND semester_id = ${semesterId}
          AND lecture_date = ${attendanceDate}::date
      `;
      continue;
    }
    // Verify slot belongs to this semester
    const slotRows = await sql`
      SELECT id FROM schedule_slots
      WHERE id = ${item.slotId} AND semester_id = ${semesterId}
      LIMIT 1
    `;
    if (slotRows.length === 0) continue;

    if (item.attended) {
      await sql`
        INSERT INTO attendance_records (user_id, semester_id, slot_id, attendance_date, status)
        VALUES (${session.user.id}, ${semesterId}, ${item.slotId}, ${attendanceDate}::date, 'present')
        ON CONFLICT (slot_id, attendance_date) DO UPDATE SET
          status = 'present',
          updated_at = now()
      `;
    } else {
      await sql`
        DELETE FROM attendance_records
        WHERE user_id = ${session.user.id}
          AND semester_id = ${semesterId}
          AND slot_id = ${item.slotId}
          AND attendance_date = ${attendanceDate}::date
      `;
    }
  }

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/assistant');
  return { ok: true };
}

export async function toggleHolidayAction(
  semesterId: string,
  holidayDate: string,
  isHoliday: boolean
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'Unauthorized' };
  }

  const check = await verifyOwnedSemesterAndDate(
    semesterId,
    session.user.id,
    holidayDate
  );
  if (check.error) {
    return { error: check.error };
  }

  if (isHoliday) {
    await sql`
      INSERT INTO holidays (user_id, semester_id, holiday_date)
      VALUES (${session.user.id}, ${semesterId}, ${holidayDate}::date)
      ON CONFLICT (semester_id, holiday_date) DO NOTHING
    `;
  } else {
    await sql`
      DELETE FROM holidays
      WHERE user_id = ${session.user.id}
        AND semester_id = ${semesterId}
        AND holiday_date = ${holidayDate}::date
    `;
  }

  revalidatePath('/');
  revalidatePath('/dashboard');
  return { ok: true };
}
