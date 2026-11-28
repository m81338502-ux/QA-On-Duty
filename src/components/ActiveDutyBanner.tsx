import {
  ArrowLeft,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Eye,
  Headphones,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { SHIFT_TYPE_META, Shift, ShiftType } from '../types/qa';
import {
  HEBREW_DAYS_FULL,
  formatHebrewDate,
  formatShortDate,
  getActiveAndNextShifts,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';

interface ActiveDutyBannerProps {
  shifts: Shift[];
  now: Date;
  isReadOnly: boolean;
  onToggleReadOnly: () => void;
  onCopyDevLink: () => void;
  onJumpToSchedule: () => void;
}

function getShiftIcon(type: ShiftType) {
  switch (type) {
    case 'support':
      return Headphones;
    case 'qa':
      return ShieldCheck;
    case 'oncall':
      return CalendarClock;
  }
}

export function ActiveDutyBanner({
  shifts,
  now,
  isReadOnly,
  onToggleReadOnly,
  onCopyDevLink,
  onJumpToSchedule,
}: ActiveDutyBannerProps) {
  const [copied, setCopied] = useState(false);
  const { activeNow, nextShifts } = getActiveAndNextShifts(shifts, now);

  const todayKey = toDateKey(now);
  const dayName = HEBREW_DAYS_FULL[now.getDay()];
  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const handleCopy = () => {
    onCopyDevLink();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label="מי התורן עכשיו"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Top strip: Heading + Live Date/Time + Quick Dev Read-Only controls */}
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-blue-600 shrink-0" />
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              מי התורן עכשיו?
            </h1>
          </div>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>
              יום {dayName}, {formatHebrewDate(todayKey)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-medium text-slate-800">
              {currentTimeStr}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>הקישור הועתק</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                <span>העתק קישור לתצוגת פיתוח</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleReadOnly}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isReadOnly
                ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                : 'bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200'
            }`}
          >
            {isReadOnly ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>מצב קריאה בלבד פעיל · חזור לעריכה</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>נעל לתצוגת פיתוח (קריאה בלבד)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Content Grid: Active Duty Now vs Next in Line */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-100">
        {/* Active Duty Column (8 cols) */}
        <div className="lg:col-span-8 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              פעילים כרגע במשמרת
            </span>
            <button
              type="button"
              onClick={onJumpToSchedule}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              <span>ללוח המלא</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeNow.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeNow.map((shift) => {
                const meta = SHIFT_TYPE_META[shift.type];
                const Icon = getShiftIcon(shift.type);
                return (
                  <div
                    key={shift.id}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {shift.startTime}–{shift.endTime}
                        </span>
                      </div>

                      <div className="mt-3 text-lg font-bold text-slate-900 leading-snug">
                        {shift.assignees.join(', ')}
                      </div>

                      {shift.notes && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {shift.notes}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center sm:text-right">
              <p className="text-sm font-medium text-slate-800">
                אין משמרת מוגדרת לשעה זו ({currentTimeStr})
              </p>
              <p className="mt-1 text-xs text-slate-500">
                ניתן להציץ בתורן הבא בתור או להוסיף משמרת מתאימה בלוח המשמרות.
              </p>
            </div>
          )}
        </div>

        {/* Next in Line Column (4 cols) */}
        <div className="lg:col-span-4 bg-slate-50/50 p-5">
          <div className="mb-3">
            <span className="text-xs font-semibold text-slate-500">
              התורן הבא בתור
            </span>
          </div>

          {nextShifts.length > 0 ? (
            <div className="space-y-3">
              {nextShifts.map((shift) => {
                const meta = SHIFT_TYPE_META[shift.type];
                const d = parseDateKey(shift.date);
                const nextDayName = HEBREW_DAYS_FULL[d.getDay()];
                const isToday = shift.date === todayKey;
                return (
                  <div
                    key={shift.id}
                    className="rounded-lg border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        {isToday ? 'היום' : `יום ${nextDayName}`} ·{' '}
                        {formatShortDate(shift.date)} · {shift.startTime}–
                        {shift.endTime}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-slate-900">
                      {shift.assignees.join(', ')}
                    </div>
                    {shift.notes && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                        {shift.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
              לא הוגדרו משמרות עתידיות עדיין.
            </div>
          )}
        </div>
      </div>

      {/* Subtle Read-Only Notice Bar when Dev View is Active */}
      {isReadOnly && (
        <div className="flex items-center gap-2 border-t border-amber-200 bg-amber-50/70 px-5 py-2.5 text-xs text-amber-900">
          <Eye className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            המערכת מוצגת כעת במצב <strong>קריאה בלבד (תצוגת פיתוח)</strong> — כפתורי הוספה, עריכה ומחיקה מוסתרים כדי למנוע שינויים בשוגג.
          </span>
        </div>
      )}
    </section>
  );
}
