import { Shift } from '../types/qa';

export const HEBREW_DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const HEBREW_DAYS_FULL = [
  'ראשון',
  'שני',
  'שלישי',
  'רביעי',
  'חמישי',
  'שישי',
  'שבת',
];

export const HEBREW_MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function getStartOfWeekSunday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sunday
  copy.setDate(copy.getDate() - day);
  return copy;
}

export function getWeekDates(anchorDate: Date): Date[] {
  const start = getStartOfWeekSunday(anchorDate);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthCalendarDates(year: number, monthIndex: number): Date[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const start = getStartOfWeekSunday(firstDayOfMonth);
  const lastDayOfMonth = new Date(year, monthIndex + 1, 0);
  const endDayOfWeek = lastDayOfMonth.getDay();
  const end = addDays(lastDayOfMonth, 6 - endDayOfWeek);

  const dates: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function formatHebrewDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getDate()} ב${HEBREW_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function formatDateTimeHebrew(isoOrLocal: string): {
  dateLabel: string;
  timeLabel: string;
} {
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) {
    return { dateLabel: isoOrLocal, timeLabel: '' };
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return {
    dateLabel: `${day}/${month}/${year}`,
    timeLabel: `${hours}:${minutes}`,
  };
}

export function toLocalDateTimeInputValue(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:${min}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface ActiveDutySummary {
  activeNow: Shift[];
  todayRemaining: Shift[];
  nextShifts: Shift[];
}

export function getActiveAndNextShifts(
  shifts: Shift[],
  now: Date = new Date()
): ActiveDutySummary {
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const sorted = [...shifts].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });

  const activeNow: Shift[] = [];
  const upcoming: Shift[] = [];

  for (const shift of sorted) {
    if (shift.date === todayKey) {
      const startMin = timeToMinutes(shift.startTime);
      const endMin = timeToMinutes(shift.endTime);
      // Handle overnight shift if endMin <= startMin
      const isActive =
        endMin > startMin
          ? nowMinutes >= startMin && nowMinutes <= endMin
          : nowMinutes >= startMin || nowMinutes <= endMin;

      if (isActive) {
        activeNow.push(shift);
      } else if (startMin > nowMinutes) {
        upcoming.push(shift);
      }
    } else if (shift.date > todayKey) {
      upcoming.push(shift);
    }
  }

  const todayRemaining = upcoming.filter((s) => s.date === todayKey);

  // Next shifts: take the earliest upcoming date/time slot (all concurrent shifts in that slot)
  let nextShifts: Shift[] = [];
  if (upcoming.length > 0) {
    const firstDate = upcoming[0].date;
    const firstStart = upcoming[0].startTime;
    nextShifts = upcoming.filter(
      (s) => s.date === firstDate && s.startTime === firstStart
    );
    // If there are multiple shifts on that next day (e.g. support + qa), show up to 2 from the same date
    if (nextShifts.length < 2) {
      nextShifts = upcoming.filter((s) => s.date === firstDate).slice(0, 2);
    }
  }

  return {
    activeNow,
    todayRemaining,
    nextShifts,
  };
}

export interface WeeklyShiftStats {
  total: number;
  completed: number;
  active: number;
  upcoming: number;
  byType: {
    support: { total: number; completed: number };
    qa: { total: number; completed: number };
    oncall: { total: number; completed: number };
  };
  byAssignee: { name: string; count: number }[];
  weekStartKey: string;
  weekEndKey: string;
}

export function getWeeklyShiftStats(
  shifts: Shift[],
  now: Date = new Date()
): WeeklyShiftStats {
  const weekDates = getWeekDates(now);
  const weekStartKey = toDateKey(weekDates[0]);
  const weekEndKey = toDateKey(weekDates[6]);
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const weekShifts = shifts.filter(
    (s) => s.date >= weekStartKey && s.date <= weekEndKey
  );

  let completed = 0;
  let active = 0;
  let upcoming = 0;

  const byType: WeeklyShiftStats['byType'] = {
    support: { total: 0, completed: 0 },
    qa: { total: 0, completed: 0 },
    oncall: { total: 0, completed: 0 },
  };

  const assigneeMap = new Map<string, number>();

  for (const s of weekShifts) {
    byType[s.type].total += 1;

    const startMin = timeToMinutes(s.startTime);
    const endMin = timeToMinutes(s.endTime);

    let isDone = false;
    let isActiveNow = false;

    if (s.date < todayKey) {
      isDone = true;
    } else if (s.date > todayKey) {
      isDone = false;
    } else {
      // Today
      if (endMin > startMin) {
        if (nowMinutes > endMin) {
          isDone = true;
        } else if (nowMinutes >= startMin) {
          isActiveNow = true;
        }
      } else {
        if (nowMinutes >= startMin || nowMinutes <= endMin) {
          isActiveNow = true;
        }
      }
    }

    if (isDone) {
      completed += 1;
      byType[s.type].completed += 1;
    } else if (isActiveNow) {
      active += 1;
    } else {
      upcoming += 1;
    }

    for (const person of s.assignees) {
      const trimmed = person.trim();
      if (trimmed) {
        assigneeMap.set(trimmed, (assigneeMap.get(trimmed) || 0) + 1);
      }
    }
  }

  const byAssignee = Array.from(assigneeMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'he'));

  return {
    total: weekShifts.length,
    completed,
    active,
    upcoming,
    byType,
    byAssignee,
    weekStartKey,
    weekEndKey,
  };
}
