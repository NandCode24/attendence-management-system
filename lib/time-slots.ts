export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export function getTodayISTDateISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
  }).format(new Date());
}

export function getDayName(dayOfWeek: number): string {
  return DAY_NAMES[dayOfWeek - 1] ?? 'Day';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const [hRaw, m] = hhmm.split(':').map(Number);
  const h = hRaw ?? 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m ?? 0).padStart(2, '0')} ${period}`;
}

export interface GeneratedSlot {
  slotOrder: number;
  startTime: string;
  endTime: string;
  beforeLunch: boolean;
}

/**
 * Generates ~1-hour lecture slots between startTime and endTime,
 * splitting cleanly around an optional lunch break.
 */
export function generateDaySlots(
  startTime: string,
  endTime: string,
  lunchStart?: string | null,
  lunchEnd?: string | null
): GeneratedSlot[] {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end <= start) return [];

  const hasLunch =
    Boolean(lunchStart) &&
    Boolean(lunchEnd) &&
    timeToMinutes(lunchEnd!) > timeToMinutes(lunchStart!) &&
    timeToMinutes(lunchStart!) > start &&
    timeToMinutes(lunchEnd!) < end;

  const lStart = hasLunch ? timeToMinutes(lunchStart!) : -1;
  const lEnd = hasLunch ? timeToMinutes(lunchEnd!) : -1;

  const slots: GeneratedSlot[] = [];
  let order = 1;

  const fillRange = (rangeStart: number, rangeEnd: number, beforeLunch: boolean) => {
    let cursor = rangeStart;
    while (cursor + 40 <= rangeEnd) {
      const next = Math.min(cursor + 60, rangeEnd);
      // If remaining after next is tiny (< 35 mins), absorb it into this slot
      const finalEnd = rangeEnd - next > 0 && rangeEnd - next < 35 ? rangeEnd : next;
      slots.push({
        slotOrder: order++,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(finalEnd),
        beforeLunch,
      });
      cursor = finalEnd;
    }
  };

  if (hasLunch) {
    fillRange(start, lStart, true);
    fillRange(lEnd, end, false);
  } else {
    fillRange(start, end, true);
  }

  return slots;
}
