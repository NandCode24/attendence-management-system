'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

  if (!DATE_RE.test(attendanceDate)) {
    return { error: 'Invalid date' };
  }

  // Verify semester ownership (IDOR protection)
  const semRows = await sql`
    SELECT id FROM semesters
    WHERE id = ${semesterId} AND user_id = ${session.user.id}
    LIMIT 1
  `;
  if (semRows.length === 0) {
    return { error: 'Forbidden' };
  }

  for (const item of updates) {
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

  if (!DATE_RE.test(holidayDate)) {
    return { error: 'Invalid date' };
  }

  // Verify semester ownership (IDOR protection)
  const semRows = await sql`
    SELECT id FROM semesters
    WHERE id = ${semesterId} AND user_id = ${session.user.id}
    LIMIT 1
  `;
  if (semRows.length === 0) {
    return { error: 'Forbidden' };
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
