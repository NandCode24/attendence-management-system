'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type {
  DayConfigInput,
  ExamPeriodInput,
  SlotInput,
  SubjectInput,
} from '@/app/schedule/actions';
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  isAdminAuthenticated,
  verifyAdminCredentials,
} from '@/lib/admin-auth';
import { sql } from '@/lib/db';
import { applyTemplateToSemester } from '@/lib/template-sync';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type AdminLoginState = { error: string } | null;

export async function adminLoginAction(
  _prevState: AdminLoginState,
  formData: FormData
): Promise<AdminLoginState> {
  const adminId = (formData.get('adminId') as string | null)?.trim() ?? '';
  const password = (formData.get('password') as string | null) ?? '';

  if (!adminId || !password) {
    return { error: 'Admin ID and password are required.' };
  }

  if (!verifyAdminCredentials(adminId, password)) {
    return { error: 'Invalid Admin ID or password.' };
  }

  await createAdminSessionCookie();
  revalidatePath('/admin');
  redirect('/admin');
}

export async function adminLogoutAction() {
  await clearAdminSessionCookie();
  revalidatePath('/admin');
  redirect('/admin');
}

export interface AdminBatchPayload {
  batch: string;
  slots: SlotInput[];
}

export interface SaveAdminDivisionPayload {
  course: string;
  branch: string;
  year: string;
  semesterNumber: number;
  division: string;
  workingDays: number;
  semesterEndDate: string | null;
  examPeriods: ExamPeriodInput[];
  subjects: SubjectInput[];
  dayConfigs: DayConfigInput[];
  batches: AdminBatchPayload[];
  syncExistingUsers: boolean;
}

async function syncTemplateToMatchingStudents(
  course: string,
  branch: string,
  year: string,
  semesterNumber: number,
  division: string,
  batch: string,
  workingDays: number,
  semesterEndDate: string | null,
  examPeriods: ExamPeriodInput[],
  subjects: SubjectInput[],
  dayConfigs: DayConfigInput[],
  slots: SlotInput[]
): Promise<number> {
  const matchingStudents = (await sql`
    SELECT sp.user_id, s.id AS semester_id
    FROM student_profiles sp
    JOIN semesters s ON s.user_id = sp.user_id AND s.is_active = true
    WHERE sp.course = ${course}
      AND sp.branch = ${branch}
      AND sp.year = ${year}
      AND sp.division = ${division}
      AND sp.batch = ${batch}
      AND (s.semester_number = ${semesterNumber} OR s.semester_number IS NULL)
  `) as Array<{ user_id: string; semester_id: string }>;

  let syncedCount = 0;

  for (const stu of matchingStudents) {
    syncedCount++;
    await applyTemplateToSemester(stu.user_id, stu.semester_id, {
      semesterNumber,
      workingDays,
      semesterEndDate,
      examPeriods,
      subjects,
      dayConfigs,
      slots,
    });
  }

  return syncedCount;
}

export async function saveAdminDivisionAction(
  payload: SaveAdminDivisionPayload
): Promise<{ error?: string; success?: string }> {
  if (!(await isAdminAuthenticated())) {
    return { error: 'Unauthorized admin session.' };
  }

  const course = payload.course.trim();
  const branch = payload.branch.trim();
  const year = payload.year.trim();
  const division = payload.division.trim();
  const semNum = Math.max(1, Math.min(12, Number(payload.semesterNumber) || 1));
  const workingDays = Math.max(1, Math.min(7, Number(payload.workingDays) || 5));

  if (!course || !branch || !year || !division) {
    return { error: 'Course, Branch, Year, and Division are required.' };
  }

  if (payload.subjects.length === 0) {
    return { error: 'Add at least one subject before saving.' };
  }

  if (payload.batches.length === 0) {
    return { error: 'Add at least one batch for this division.' };
  }

  const endDate =
    payload.semesterEndDate && DATE_RE.test(payload.semesterEndDate)
      ? payload.semesterEndDate
      : null;

  const validExams = payload.examPeriods.filter(
    (ep) => ep.startDate && ep.endDate && ep.endDate >= ep.startDate
  );

  let totalSynced = 0;

  for (const batchItem of payload.batches) {
    const batchName = batchItem.batch.trim();
    if (!batchName) {
      return { error: 'Every batch must have a name.' };
    }
    if (batchItem.slots.length === 0) {
      return {
        error: `Batch "${batchName}" must have at least one assigned lecture or lab slot.`,
      };
    }

    await sql`
      INSERT INTO admin_timetable_templates (
        course, branch, year, semester_number, division, batch,
        working_days, semester_end_date, exam_periods, subjects, day_configs, slots, is_active
      )
      VALUES (
        ${course},
        ${branch},
        ${year},
        ${semNum},
        ${division},
        ${batchName},
        ${workingDays},
        ${endDate}::date,
        ${JSON.stringify(validExams)}::jsonb,
        ${JSON.stringify(payload.subjects)}::jsonb,
        ${JSON.stringify(payload.dayConfigs)}::jsonb,
        ${JSON.stringify(batchItem.slots)}::jsonb,
        true
      )
      ON CONFLICT (course, branch, year, semester_number, division, batch) DO UPDATE SET
        working_days = EXCLUDED.working_days,
        semester_end_date = EXCLUDED.semester_end_date,
        exam_periods = EXCLUDED.exam_periods,
        subjects = EXCLUDED.subjects,
        day_configs = EXCLUDED.day_configs,
        slots = EXCLUDED.slots,
        is_active = true,
        updated_at = now()
    `;

    if (payload.syncExistingUsers) {
      totalSynced += await syncTemplateToMatchingStudents(
        course,
        branch,
        year,
        semNum,
        division,
        batchName,
        workingDays,
        endDate,
        validExams,
        payload.subjects,
        payload.dayConfigs,
        batchItem.slots
      );
    }
  }

  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/onboarding');
  revalidatePath('/profile');
  revalidatePath('/assistant');

  return {
    success: `Saved Division ${division} (${payload.batches.length} batch${payload.batches.length === 1 ? '' : 'es'})${
      payload.syncExistingUsers
        ? ` and synced ${totalSynced} active student${totalSynced === 1 ? '' : 's'}.`
        : '.'
    }`,
  };
}

export async function deleteAdminTemplateAction(
  templateId: string
): Promise<{ error?: string }> {
  if (!(await isAdminAuthenticated())) {
    return { error: 'Unauthorized admin session.' };
  }

  await sql`
    DELETE FROM admin_timetable_templates WHERE id = ${templateId}
  `;

  revalidatePath('/admin');
  revalidatePath('/schedule');
  revalidatePath('/onboarding');
  revalidatePath('/profile');
  return {};
}
