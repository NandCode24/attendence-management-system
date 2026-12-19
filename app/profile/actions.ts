'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import type { AdminTemplateRecord } from '@/lib/admin-data';
import { sql } from '@/lib/db';
import { applyTemplateToSemester } from '@/lib/template-sync';

export type ProfileActionState = {
  error?: string;
  success?: string;
} | null;

export async function updateProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const name = (formData.get('name') as string | null)?.trim() ?? '';
  const courseChoice = (formData.get('course') as string | null)?.trim() ?? '';
  const customCourse =
    (formData.get('customCourse') as string | null)?.trim() ?? '';
  const branchChoice = (formData.get('branch') as string | null)?.trim() ?? '';
  const customBranch =
    (formData.get('customBranch') as string | null)?.trim() ?? '';
  const yearChoice = (formData.get('year') as string | null)?.trim() ?? '';
  const customYearNum =
    (formData.get('customYearNumber') as string | null)?.trim() ?? '';
  const division =
    (formData.get('division') as string | null)?.trim() ?? '';
  const batch =
    (formData.get('batch') as string | null)?.trim() ?? '';

  const course = courseChoice === 'Other' ? customCourse : courseChoice;
  const branch = branchChoice === 'Other' ? customBranch : branchChoice;
  const year =
    yearChoice === 'Other'
      ? customYearNum
        ? `Year ${customYearNum}`
        : ''
      : yearChoice;

  if (!name || !course || !branch || !year) {
    return { error: 'All fields are required.' };
  }

  if (
    name.length > 100 ||
    course.length > 100 ||
    branch.length > 100 ||
    year.length > 30 ||
    division.length > 30 ||
    batch.length > 20
  ) {
    return { error: 'Input length exceeds allowed limit.' };
  }

  await sql`
    UPDATE student_profiles
    SET
      name = ${name},
      course = ${course},
      branch = ${branch},
      year = ${year},
      division = ${division},
      batch = ${batch},
      updated_at = now()
    WHERE user_id = ${session.user.id}
  `;

  // If the student selected a Division & Batch that has an admin template and an active semester, sync it
  if (division && batch) {
    const [tplRows, semRows] = await Promise.all([
      sql`
        SELECT
          semester_number, working_days, semester_end_date::text AS semester_end_date,
          exam_periods, subjects, day_configs, slots
        FROM admin_timetable_templates
        WHERE is_active = true
          AND course = ${course}
          AND branch = ${branch}
          AND year = ${year}
          AND division = ${division}
          AND batch = ${batch}
        LIMIT 1
      `,
      sql`
        SELECT id FROM semesters
        WHERE user_id = ${session.user.id} AND is_active = true
        ORDER BY created_at DESC
        LIMIT 1
      `,
    ]);

    const tpl = tplRows[0] as AdminTemplateRecord | undefined;
    const activeSem = semRows[0] as { id: string } | undefined;
    if (tpl && activeSem) {
      await applyTemplateToSemester(session.user.id, activeSem.id, {
        semesterNumber: tpl.semester_number,
        workingDays: tpl.working_days,
        semesterEndDate: tpl.semester_end_date,
        examPeriods: tpl.exam_periods,
        subjects: tpl.subjects,
        dayConfigs: tpl.day_configs,
        slots: tpl.slots,
      });
    }
  }

  revalidatePath('/profile');
  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/assistant');
  return { success: 'Profile updated successfully.' };
}

export async function deleteAccountAction(): Promise<{ error?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const userId = session.user.id;

  await sql`DELETE FROM attendance_records WHERE user_id = ${userId}`;
  await sql`DELETE FROM holidays WHERE user_id = ${userId}`;
  await sql`DELETE FROM exam_periods WHERE user_id = ${userId}`;
  await sql`
    DELETE FROM schedule_slots
    WHERE semester_id IN (SELECT id FROM semesters WHERE user_id = ${userId})
  `;
  await sql`
    DELETE FROM day_configs
    WHERE semester_id IN (SELECT id FROM semesters WHERE user_id = ${userId})
  `;
  await sql`DELETE FROM subjects WHERE user_id = ${userId}`;
  await sql`DELETE FROM semesters WHERE user_id = ${userId}`;
  await sql`DELETE FROM chat_messages WHERE user_id = ${userId}`;
  await sql`DELETE FROM push_notification_logs WHERE user_id = ${userId}`;
  await sql`DELETE FROM push_subscriptions WHERE user_id = ${userId}`;
  await sql`DELETE FROM student_profiles WHERE user_id = ${userId}`;

  try {
    await auth.deleteUser({});
  } catch {
    // Fallback to signOut if deleteUser isn't enabled on the auth project
  }

  try {
    await auth.signOut();
  } catch {
    // Session may already be invalidated by deleteUser
  }

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/profile');
  revalidatePath('/assistant');
  redirect('/');
}
