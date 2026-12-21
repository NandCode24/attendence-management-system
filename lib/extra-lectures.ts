import type { ScheduleSlotRecord } from './schedule-data';

export interface ExtraLecture extends ScheduleSlotRecord {
  lecture_date: string;
  attended: boolean;
}

export function slotsOnDate(slots: ScheduleSlotRecord[], extras: ExtraLecture[],
  date: string, weekday: number, workingDays: number): ScheduleSlotRecord[] {
  return [
    ...slots.filter(s => weekday <= workingDays && s.day_of_week === weekday),
    ...extras.filter(s => s.lecture_date === date),
  ].sort((a, b) => a.start_time.localeCompare(b.start_time));
}

export function checkTime(start: string, end: string,
  slots: Pick<ScheduleSlotRecord, 'start_time' | 'end_time'>[]) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!time.test(start) || !time.test(end) || start >= end)
    return 'Choose an end time after the start time.';
  if (slots.some(s => start < s.end_time.slice(0,5) && end > s.start_time.slice(0,5)))
    return 'This time overlaps another class. Choose a free time.';
}
