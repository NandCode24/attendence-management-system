'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export interface SubjectInput {
  tempId: string;
  name: string;
  hasLecture: boolean;
  hasLab: boolean;
}

export interface DayConfigInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  lunchStart: string | null;
  lunchEnd: string | null;
}

export interface SlotInput {
  dayOfWeek: number;
  subjectTempId: string;
  sessionType: 'lecture' | 'lab';
  startTime: string;
  endTime: string;
  slotOrder: number;
}

export interface SaveSchedulePayload {
  semesterName: string;
  workingDays: number;
  startDate: string;
  subjects: SubjectInput[];
  dayConfigs: DayConfigInput[];
  slots: SlotInput[];
}

export async function saveScheduleAction(
  payload: SaveSchedulePayload
): Promise<{ error?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'You must be signed in.' };
  }

  if (payload.workingDays < 1 || payload.workingDays > 7) {
    return { error: 'Working days must be between 1 and 7.' };
  }

  if (payload.subjects.length === 0) {
    return { error: 'Please add at least one subject.' };
  }

  for (const subj of payload.subjects) {
    if (!subj.name.trim()) {
      return { error: 'Every subject must have a name.' };
    }
    if (!subj.hasLecture && !subj.hasLab) {
      return {
        error: `Subject "${subj.name}" must have at least Lecture or Lab selected.`,
      };
    }
  }

  const userId = session.user.id;

  // Deactivate any previous active semester
  await sql`
    UPDATE semesters
    SET is_active = false
    WHERE user_id = ${userId} AND is_active = true
  `;

  const semesterRows = await sql`
    INSERT INTO semesters (user_id, name, working_days, start_date, is_active)
    VALUES (
      ${userId},
      ${payload.semesterName.trim() || 'Current Semester'},
      ${payload.workingDays},
      ${payload.startDate}::date,
      true
    )
    RETURNING id
  `;
  const semesterId = semesterRows[0].id as string;

  // Insert subjects and map tempId -> real UUID
  const subjectIdMap = new Map<string, string>();
  for (const subj of payload.subjects) {
    const inserted = await sql`
      INSERT INTO subjects (semester_id, user_id, name, has_lecture, has_lab)
      VALUES (${semesterId}, ${userId}, ${subj.name.trim()}, ${subj.hasLecture}, ${subj.hasLab})
      RETURNING id
    `;
    subjectIdMap.set(subj.tempId, inserted[0].id as string);
  }

  // Insert day configs
  for (const dc of payload.dayConfigs) {
    await sql`
      INSERT INTO day_configs (semester_id, day_of_week, start_time, end_time, lunch_start, lunch_end)
      VALUES (
        ${semesterId},
        ${dc.dayOfWeek},
        ${dc.startTime},
        ${dc.endTime},
        ${dc.lunchStart},
        ${dc.lunchEnd}
      )
    `;
  }

  // Insert schedule slots
  for (const slot of payload.slots) {
    const realSubjectId = subjectIdMap.get(slot.subjectTempId);
    if (!realSubjectId) continue;

    await sql`
      INSERT INTO schedule_slots (
        semester_id, subject_id, day_of_week, session_type, start_time, end_time, slot_order
      )
      VALUES (
        ${semesterId},
        ${realSubjectId},
        ${slot.dayOfWeek},
        ${slot.sessionType},
        ${slot.startTime},
        ${slot.endTime},
        ${slot.slotOrder}
      )
    `;
  }

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  redirect('/');
}

export async function resetSemesterAction(): Promise<{ error?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'You must be signed in.' };
  }

  await sql`
    UPDATE semesters
    SET is_active = false
    WHERE user_id = ${session.user.id} AND is_active = true
  `;

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  redirect('/schedule');
}
