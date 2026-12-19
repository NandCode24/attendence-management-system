import type {
  DayConfigInput,
  ExamPeriodInput,
  SlotInput,
  SubjectInput,
} from '@/app/schedule/actions';
import { sql } from '@/lib/db';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface TemplateSyncPayload {
  semesterNumber: number;
  workingDays: number;
  semesterEndDate: string | null;
  examPeriods: ExamPeriodInput[];
  subjects: SubjectInput[];
  dayConfigs: DayConfigInput[];
  slots: SlotInput[];
}

/**
 * Applies an admin timetable template onto a student's active semester,
 * preserving existing subject IDs by name and slot IDs when
 * (day_of_week, start_time, subject_id, session_type) match so attendance is kept accurate.
 */
export async function applyTemplateToSemester(
  userId: string,
  semesterId: string,
  tpl: TemplateSyncPayload
): Promise<void> {
  const endDate =
    tpl.semesterEndDate && DATE_RE.test(tpl.semesterEndDate)
      ? tpl.semesterEndDate
      : null;

  await sql`
    UPDATE semesters
    SET
      working_days = ${tpl.workingDays},
      semester_number = ${tpl.semesterNumber},
      end_date = COALESCE(${endDate}::date, end_date)
    WHERE id = ${semesterId} AND user_id = ${userId}
  `;

  if (endDate) {
    await sql`
      UPDATE student_profiles
      SET semester_end_date = ${endDate}::date, updated_at = now()
      WHERE user_id = ${userId}
    `;
  }

  // Sync subjects by name so existing attendance records remain intact
  const existingSubjs = (await sql`
    SELECT id, name FROM subjects WHERE semester_id = ${semesterId}
  `) as Array<{ id: string; name: string }>;
  const existingByName = new Map(
    existingSubjs.map((s) => [s.name.trim().toLowerCase(), s.id])
  );
  const subjectIdMap = new Map<string, string>();
  const keptSubjectIds = new Set<string>();

  for (const subj of tpl.subjects) {
    const cleanName = subj.name.trim();
    const existingId = existingByName.get(cleanName.toLowerCase());
    if (existingId) {
      await sql`
        UPDATE subjects
        SET name = ${cleanName}, has_lecture = ${subj.hasLecture}, has_lab = ${subj.hasLab}
        WHERE id = ${existingId} AND semester_id = ${semesterId}
      `;
      subjectIdMap.set(subj.tempId, existingId);
      keptSubjectIds.add(existingId);
    } else {
      const inserted = (await sql`
        INSERT INTO subjects (semester_id, user_id, name, has_lecture, has_lab)
        VALUES (${semesterId}, ${userId}, ${cleanName}, ${subj.hasLecture}, ${subj.hasLab})
        RETURNING id
      `) as Array<{ id: string }>;
      subjectIdMap.set(subj.tempId, inserted[0].id);
      keptSubjectIds.add(inserted[0].id);
    }
  }

  for (const es of existingSubjs) {
    if (!keptSubjectIds.has(es.id)) {
      await sql`
        DELETE FROM subjects WHERE id = ${es.id} AND semester_id = ${semesterId}
      `;
    }
  }

  // Replace day configs
  await sql`DELETE FROM day_configs WHERE semester_id = ${semesterId}`;
  for (const dc of tpl.dayConfigs) {
    await sql`
      INSERT INTO day_configs (semester_id, day_of_week, start_time, end_time, lunch_start, lunch_end)
      VALUES (${semesterId}, ${dc.dayOfWeek}, ${dc.startTime}, ${dc.endTime}, ${dc.lunchStart}, ${dc.lunchEnd})
    `;
  }

  // Replace exam periods if provided
  const validExams = tpl.examPeriods.filter((ep) => ep.startDate && ep.endDate);
  if (validExams.length > 0) {
    await sql`DELETE FROM exam_periods WHERE semester_id = ${semesterId}`;
    for (const ep of validExams) {
      await sql`
        INSERT INTO exam_periods (semester_id, user_id, exam_type, label, start_date, end_date)
        VALUES (${semesterId}, ${userId}, ${ep.examType}, ${ep.label}, ${ep.startDate}::date, ${ep.endDate}::date)
      `;
    }
  }

  // Sync slots preserving slot_id only when day, start_time, subject_id, and session_type match
  const existingSlots = (await sql`
    SELECT id, day_of_week, start_time, subject_id, session_type
    FROM schedule_slots
    WHERE semester_id = ${semesterId}
  `) as Array<{
    id: string;
    day_of_week: number;
    start_time: string;
    subject_id: string;
    session_type: string;
  }>;
  const slotLookup = new Map(
    existingSlots.map((es) => [
      `${es.day_of_week}|${es.start_time}|${es.subject_id}|${es.session_type}`,
      es.id,
    ])
  );
  const keptSlotIds = new Set<string>();

  for (const slot of tpl.slots) {
    const realSubjId = subjectIdMap.get(slot.subjectTempId);
    if (!realSubjId) continue;
    const matchId = slotLookup.get(
      `${slot.dayOfWeek}|${slot.startTime}|${realSubjId}|${slot.sessionType}`
    );
    if (matchId) {
      await sql`
        UPDATE schedule_slots
        SET end_time = ${slot.endTime}, slot_order = ${slot.slotOrder}
        WHERE id = ${matchId} AND semester_id = ${semesterId}
      `;
      keptSlotIds.add(matchId);
    } else {
      const inserted = (await sql`
        INSERT INTO schedule_slots (semester_id, subject_id, day_of_week, session_type, start_time, end_time, slot_order)
        VALUES (${semesterId}, ${realSubjId}, ${slot.dayOfWeek}, ${slot.sessionType}, ${slot.startTime}, ${slot.endTime}, ${slot.slotOrder})
        RETURNING id
      `) as Array<{ id: string }>;
      keptSlotIds.add(inserted[0].id);
    }
  }

  for (const es of existingSlots) {
    if (!keptSlotIds.has(es.id)) {
      await sql`
        DELETE FROM schedule_slots WHERE id = ${es.id} AND semester_id = ${semesterId}
      `;
    }
  }
}
