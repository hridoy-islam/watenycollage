// Shared working-pattern helpers. Patterns used to be managed on their own
// HR Settings page; they are now set per employee from the employee's
// Settings tab, and these are used there and by the leave pages.

export const WEEK_DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
] as const;

export type WeekDay = (typeof WEEK_DAYS)[number];

/** One block of work in a day - a day can be split, e.g. 09:00-12:00 and 13:00-17:00. */
export interface TimeSlot {
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
}

export interface WorkingDay {
  day: WeekDay;
  isWorkingDay: boolean;
  slots?: TimeSlot[];
  startTime?: string; // "HH:mm" - the first slot's start
  endTime?: string; // "HH:mm" - the last slot's end
  hours: number; // all slots added up, worked out by the server
}

export interface WorkingPattern {
  _id: string;
  patternId: string;
  name: string;
  days: WorkingDay[];
  totalWeeklyHours?: number;
}

/**
 * "7:30", "7.5" or "8" -> decimal hours. Null for anything that is not a
 * sensible length of day (more than 0, up to 24).
 */
export const parseHours = (input: string): number | null => {
  const value = input.trim();
  let hours: number;
  if (/^\d{1,2}:\d{1,2}$/.test(value)) {
    const [h, m] = value.split(':').map(Number);
    if (m >= 60) return null;
    hours = h + m / 60;
  } else if (/^\d{1,2}(\.\d+)?$/.test(value)) {
    hours = Number(value);
  } else {
    return null;
  }
  return hours > 0 && hours <= 24 ? hours : null;
};

/** 7.5 -> "7:30", the way hours are entered and read on a pattern. */
export const formatHours = (hours?: number | null) => {
  if (hours === null || hours === undefined) return '-';
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}`;
};

/** "09:00" -> 540 minutes after midnight; null if not a valid HH:mm time. */
export const timeToMinutes = (time?: string): number | null => {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((time || '').trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/** 540 -> "09:00". */
export const minutesToTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * Hours between a start and end time, the same way the server works them out.
 * Null when either is missing or the end is not after the start.
 */
export const hoursBetween = (start?: string, end?: string): number | null => {
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (s === null || e === null || e <= s) return null;
  return (e - s) / 60;
};

/**
 * A day's time slots. Patterns saved before days could be split carry only
 * a startTime/endTime, which is read as a single slot.
 */
export const daySlots = (
  day?: Pick<WorkingDay, 'slots' | 'startTime' | 'endTime'> | null
): TimeSlot[] => {
  if (!day) return [];
  if (Array.isArray(day.slots) && day.slots.length > 0) return day.slots;
  if (day.startTime && day.endTime) {
    return [{ startTime: day.startTime, endTime: day.endTime }];
  }
  return [];
};

/** "09:00 - 12:00, 13:00 - 17:00" - a day's slots for a label or tooltip. */
export const formatSlots = (
  day?: Pick<WorkingDay, 'slots' | 'startTime' | 'endTime'> | null
) =>
  daySlots(day)
    .map((s) => `${s.startTime} - ${s.endTime}`)
    .join(', ');
