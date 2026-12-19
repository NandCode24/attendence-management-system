'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { insertSubjectIntoDepartmentTable } from '@/lib/department-db';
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

export interface ExamPeriodInput {
  examType: 'sessional_1' | 'sessional_2' | 'sessional_3' | 'end_sem';
  label: string;
  startDate: string;
  endDate: string;
}

export interface SaveSchedulePayload {
  existingSemesterId?: string | null;
  semesterNumber: number;
  workingDays: number;
  startDate: string;
  endDate?: string | null;
  examPeriods?: ExamPeriodInput[];
  subjects: SubjectInput[];
  dayConfigs: DayConfigInput[];
  slots: SlotInput[];
  division?: string;
  batch?: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveScheduleAction(
  payload: SaveSchedulePayload
): Promise<{ error?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'You must be signed in.' };
  }

  const semNum = Math.floor(Number(payload.semesterNumber));
  if (!Number.isFinite(semNum) || semNum < 1 || semNum > 12) {
    return { error: 'Semester number must be between 1 and 12.' };
  }

  if (
    !Number.isInteger(payload.workingDays) ||
    payload.workingDays < 1 ||
    payload.workingDays > 7
  ) {
    return { error: 'Working days must be between 1 and 7.' };
  }

  if (!DATE_RE.test(payload.startDate)) {
    return { error: 'Invalid start date format.' };
  }

  const endDate = payload.endDate?.trim() || null;
  if (endDate) {
    if (!DATE_RE.test(endDate)) {
      return { error: 'Invalid end date format.' };
    }
    if (endDate <= payload.startDate) {
      return { error: 'Semester end date must be after start date.' };
    }
  }

  if (payload.subjects.length === 0 || payload.subjects.length > 30) {
    return { error: 'Please add between 1 and 30 subjects.' };
  }

  for (const subj of payload.subjects) {
    const cleanName = subj.name.trim();
    if (!cleanName || cleanName.length > 100) {
      return { error: 'Every subject must have a valid name (max 100 chars).' };
    }
    if (!subj.hasLecture && !subj.hasLab) {
      return {
        error: `Subject "${cleanName}" must have at least Lecture or Lab selected.`,
      };
    }
  }

  for (const dc of payload.dayConfigs) {
    if (
      dc.dayOfWeek < 1 ||
      dc.dayOfWeek > 7 ||
      !TIME_RE.test(dc.startTime) ||
      !TIME_RE.test(dc.endTime)
    ) {
      return { error: 'Invalid day timing configuration.' };
    }
  }

  const ALLOWED_EXAM_TYPES = new Set([
    'sessional_1',
    'sessional_2',
    'sessional_3',
    'end_sem',
  ]);
  const validExams = (payload.examPeriods ?? []).filter(
    (ep) => ep.startDate && ep.endDate
  );
  for (const ep of validExams) {
    if (
      !ALLOWED_EXAM_TYPES.has(ep.examType) ||
      !DATE_RE.test(ep.startDate) ||
      !DATE_RE.test(ep.endDate) ||
      ep.endDate < ep.startDate
    ) {
      return {
        error: `Invalid date range for ${ep.label}. End date must be on or after start date.`,
      };
    }
  }

  const userId = session.user.id;
  const semesterName = `Semester ${semNum}`;

  // Fetch student's course & department/branch for department-wise subject table storage
  const profileRows = await sql`
    SELECT course, branch FROM student_profiles WHERE user_id = ${userId} LIMIT 1
  `;
  const userCourse = (profileRows[0]?.course as string | undefined) ?? '';
  const userBranch = (profileRows[0]?.branch as string | undefined) ?? 'Other';

  let semesterId: string | null = null;
  let isUpdating = false;

  if (payload.existingSemesterId && UUID_RE.test(payload.existingSemesterId)) {
    const owned = await sql`
      SELECT id FROM semesters
      WHERE id = ${payload.existingSemesterId} AND user_id = ${userId} AND is_active = true
      LIMIT 1
    `;
    if (owned.length > 0) {
      semesterId = owned[0].id as string;
      isUpdating = true;
    }
  }

  if (isUpdating && semesterId) {
    // Update existing semester in-place so attendance_records & holidays stay intact
    await sql`
      UPDATE semesters
      SET
        name = ${semesterName},
        semester_number = ${semNum},
        working_days = ${payload.workingDays},
        start_date = ${payload.startDate}::date,
        end_date = ${endDate}::date
      WHERE id = ${semesterId} AND user_id = ${userId}
    `;
  } else {
    // Deactivate any previous active semester and create a new one
    await sql`
      UPDATE semesters
      SET is_active = false
      WHERE user_id = ${userId} AND is_active = true
    `;

    const semesterRows = await sql`
      INSERT INTO semesters (user_id, name, semester_number, working_days, start_date, end_date, is_active)
      VALUES (
        ${userId},
        ${semesterName},
        ${semNum},
        ${payload.workingDays},
        ${payload.startDate}::date,
        ${endDate}::date,
        true
      )
      RETURNING id
    `;
    semesterId = semesterRows[0].id as string;
  }

  // Keep student_profiles semester dates (and optional division/batch) in sync
  const cleanDivision = payload.division?.trim();
  const cleanBatch = payload.batch?.trim();
  await sql`
    UPDATE student_profiles
    SET
      semester_start_date = ${payload.startDate}::date,
      semester_end_date = ${endDate}::date,
      division = COALESCE(${cleanDivision || null}, division),
      batch = COALESCE(${cleanBatch || null}, batch),
      updated_at = now()
    WHERE user_id = ${userId}
  `;

  // Sync subjects (preserve existing UUIDs when updating)
  const existingSubjects = isUpdating
    ? ((await sql`
        SELECT id FROM subjects WHERE semester_id = ${semesterId}
      `) as { id: string }[])
    : [];
  const existingSubjectIds = new Set(existingSubjects.map((s) => s.id));
  const keptSubjectIds = new Set<string>();
  const subjectIdMap = new Map<string, string>();

  for (const subj of payload.subjects) {
    const cleanName = subj.name.trim();
    if (isUpdating && existingSubjectIds.has(subj.tempId)) {
      await sql`
        UPDATE subjects
        SET name = ${cleanName}, has_lecture = ${subj.hasLecture}, has_lab = ${subj.hasLab}
        WHERE id = ${subj.tempId} AND semester_id = ${semesterId}
      `;
      subjectIdMap.set(subj.tempId, subj.tempId);
      keptSubjectIds.add(subj.tempId);
    } else {
      const inserted = await sql`
        INSERT INTO subjects (semester_id, user_id, name, has_lecture, has_lab)
        VALUES (${semesterId}, ${userId}, ${cleanName}, ${subj.hasLecture}, ${subj.hasLab})
        RETURNING id
      `;
      const subjectId = inserted[0].id as string;
      subjectIdMap.set(subj.tempId, subjectId);
      keptSubjectIds.add(subjectId);

      await insertSubjectIntoDepartmentTable({
        course: userCourse,
        branch: userBranch,
        subjectId,
        semesterId,
        userId,
        name: cleanName,
        hasLecture: subj.hasLecture,
        hasLab: subj.hasLab,
      });
    }
  }

  if (isUpdating) {
    for (const oldId of existingSubjectIds) {
      if (!keptSubjectIds.has(oldId)) {
        await sql`
          DELETE FROM subjects WHERE id = ${oldId} AND semester_id = ${semesterId}
        `;
      }
    }
  }

  // Replace day configs cleanly
  if (isUpdating) {
    await sql`DELETE FROM day_configs WHERE semester_id = ${semesterId}`;
  }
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

  // Sync exam periods
  if (isUpdating) {
    await sql`DELETE FROM exam_periods WHERE semester_id = ${semesterId}`;
  }
  for (const ep of validExams) {
    await sql`
      INSERT INTO exam_periods (semester_id, user_id, exam_type, label, start_date, end_date)
      VALUES (
        ${semesterId},
        ${userId},
        ${ep.examType},
        ${ep.label.slice(0, 60)},
        ${ep.startDate}::date,
        ${ep.endDate}::date
      )
    `;
  }

  // Sync schedule_slots preserving slot IDs (and attendance_records) for matching (day_of_week, start_time)
  const existingSlots = isUpdating
    ? ((await sql`
        SELECT id, day_of_week, start_time FROM schedule_slots WHERE semester_id = ${semesterId}
      `) as { id: string; day_of_week: number; start_time: string }[])
    : [];

  const existingSlotLookup = new Map<string, string>();
  for (const es of existingSlots) {
    existingSlotLookup.set(`${es.day_of_week}|${es.start_time}`, es.id);
  }
  const keptSlotIds = new Set<string>();

  for (const slot of payload.slots) {
    const realSubjectId = subjectIdMap.get(slot.subjectTempId);
    if (!realSubjectId) continue;
    if (
      slot.dayOfWeek < 1 ||
      slot.dayOfWeek > 7 ||
      !TIME_RE.test(slot.startTime) ||
      !TIME_RE.test(slot.endTime) ||
      (slot.sessionType !== 'lecture' && slot.sessionType !== 'lab')
    ) {
      continue;
    }

    const matchKey = `${slot.dayOfWeek}|${slot.startTime}`;
    const existingSlotId = existingSlotLookup.get(matchKey);

    if (isUpdating && existingSlotId) {
      await sql`
        UPDATE schedule_slots
        SET
          subject_id = ${realSubjectId},
          session_type = ${slot.sessionType},
          end_time = ${slot.endTime},
          slot_order = ${slot.slotOrder}
        WHERE id = ${existingSlotId} AND semester_id = ${semesterId}
      `;
      keptSlotIds.add(existingSlotId);
    } else {
      const insertedSlot = await sql`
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
        RETURNING id
      `;
      keptSlotIds.add(insertedSlot[0].id as string);
    }
  }

  if (isUpdating) {
    for (const es of existingSlots) {
      if (!keptSlotIds.has(es.id)) {
        await sql`
          DELETE FROM schedule_slots WHERE id = ${es.id} AND semester_id = ${semesterId}
        `;
      }
    }
  }

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/profile');
  revalidatePath('/assistant');
  redirect('/');
}

export async function updateSemesterDatesAction(
  semesterId: string,
  startDate: string,
  endDate: string
): Promise<{ error?: string; success?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'You must be signed in.' };
  }

  if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) {
    return { error: 'Please enter valid semester start and end dates.' };
  }

  if (endDate <= startDate) {
    return { error: 'Semester end date must be after start date.' };
  }

  const userId = session.user.id;

  await sql`
    UPDATE semesters
    SET
      start_date = ${startDate}::date,
      end_date = ${endDate}::date
    WHERE id = ${semesterId} AND user_id = ${userId}
  `;

  await sql`
    UPDATE student_profiles
    SET
      semester_start_date = ${startDate}::date,
      semester_end_date = ${endDate}::date,
      updated_at = now()
    WHERE user_id = ${userId}
  `;

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/profile');
  revalidatePath('/assistant');

  return { success: 'Semester dates updated.' };
}

export async function resetSemesterAction(
  newStartDate?: string,
  newEndDate?: string
): Promise<{ error?: string }> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: 'You must be signed in.' };
  }

  if (newStartDate && newEndDate) {
    if (!DATE_RE.test(newStartDate) || !DATE_RE.test(newEndDate)) {
      return { error: 'Please enter valid semester start and end dates.' };
    }
    if (newEndDate <= newStartDate) {
      return { error: 'Semester end date must be after start date.' };
    }

    await sql`
      UPDATE student_profiles
      SET
        semester_start_date = ${newStartDate}::date,
        semester_end_date = ${newEndDate}::date,
        updated_at = now()
      WHERE user_id = ${session.user.id}
    `;
  }

  await sql`
    UPDATE semesters
    SET is_active = false
    WHERE user_id = ${session.user.id} AND is_active = true
  `;

  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/schedule');
  revalidatePath('/profile');
  redirect('/schedule');
}
