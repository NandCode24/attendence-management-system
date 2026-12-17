'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export async function toggleAttendanceAction(
  semesterId: string,
  slotId: string,
  attendanceDate: string,
  attended: boolean
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'Unauthorized' };
  }

  if (attended) {
    await sql`
      INSERT INTO attendance_records (user_id, semester_id, slot_id, attendance_date, status)
      VALUES (${session.user.id}, ${semesterId}, ${slotId}, ${attendanceDate}::date, 'present')
      ON CONFLICT (slot_id, attendance_date) DO UPDATE SET
        status = 'present',
        updated_at = now()
    `;
  } else {
    await sql`
      DELETE FROM attendance_records
      WHERE user_id = ${session.user.id}
        AND slot_id = ${slotId}
        AND attendance_date = ${attendanceDate}::date
    `;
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
