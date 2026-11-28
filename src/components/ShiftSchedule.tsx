import {
  ArrowLeftRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  exportShiftsToCsv,
  parseImportedCsvShifts,
  triggerFileDownload,
} from '../services/storageAdapter';
import {
  SHIFT_TYPE_META,
  Shift,
  ShiftType,
  TeamMember,
} from '../types/qa';
import {
  HEBREW_DAYS_FULL,
  HEBREW_DAYS_SHORT,
  HEBREW_MONTHS,
  addDays,
  formatShortDate,
  getMonthCalendarDates,
  getWeekDates,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';
import { ConfirmModal } from './ConfirmModal';

interface ShiftScheduleProps {
  shifts: Shift[];
  teamMembers: TeamMember[];
  isReadOnly: boolean;
  onAddShift: (shift: Omit<Shift, 'id' | 'updatedAt'>) => void;
  onUpdateShift: (shift: Shift) => void;
  onDeleteShift: (id: string) => void;
  onBulkAddShifts: (
    newShifts: Omit<Shift, 'id' | 'updatedAt'>[],
    replaceRange?: { from: string; to: string; types: ShiftType[] }
  ) => void;
  onSwapShifts: (shiftIdA: string, shiftIdB: string) => void;
  onImportShifts: (imported: Shift[]) => void;
  onNotify: (text: string, variant?: 'success' | 'error' | 'info') => void;
}

type CalendarViewMode = 'week' | 'month';

export function ShiftSchedule({
  shifts,
  teamMembers,
  isReadOnly,
  onAddShift,
  onUpdateShift,
  onDeleteShift,
  onBulkAddShifts,
  onSwapShifts,
  onImportShifts,
  onNotify,
}: ShiftScheduleProps) {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [typeFilter, setTypeFilter] = useState<ShiftType | 'all'>('all');

  // Shift Add/Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [formDate, setFormDate] = useState(() => toDateKey(new Date()));
  const [formStartTime, setFormStartTime] = useState('08:30');
  const [formEndTime, setFormEndTime] = useState('17:30');
  const [formType, setFormType] = useState<ShiftType>('support');
  const [formAssigneesText, setFormAssigneesText] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Rotation Generator Modal state
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [genStartDate, setGenStartDate] = useState(() => toDateKey(new Date()));
  const [genDaysCount, setGenDaysCount] = useState(14);
  const [genMode, setGenMode] = useState<'both' | ShiftType>('both');
  const [genPeriod, setGenPeriod] = useState<'both' | 'morning' | 'evening'>('both');
  const [genSkipWeekend, setGenSkipWeekend] = useState(true);
  const [genSelectedMembers, setGenSelectedMembers] = useState<string[]>(() =>
    teamMembers.filter((m) => m.active).map((m) => m.name)
  );

  // Swap Modal state
  const [swapOpen, setSwapOpen] = useState(false);
  const [swapIdA, setSwapIdA] = useState('');
  const [swapIdB, setSwapIdB] = useState('');

  // Delete confirmation state
  const [pendingDeleteShift, setPendingDeleteShift] = useState<Shift | null>(
    null
  );
  const [pendingRotation, setPendingRotation] = useState<{
    shifts: Omit<Shift, 'id' | 'updatedAt'>[];
    from: string;
    to: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const todayKey = toDateKey(new Date());

  const filteredShifts = useMemo(() => {
    if (typeFilter === 'all') return shifts;
    return shifts.filter((s) => s.type === typeFilter);
  }, [shifts, typeFilter]);

  const shiftsByDate = useMemo(() => {
    const map = new Map<string, Shift[]>();
    for (const s of filteredShifts) {
      const list = map.get(s.date) || [];
      list.push(s);
      map.set(s.date, list);
    }
    for (const [, list] of map.entries()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [filteredShifts]);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthDates = useMemo(
    () =>
      getMonthCalendarDates(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate]
  );

  const rangeLabel = useMemo(() => {
    if (viewMode === 'week') {
      const start = weekDates[0];
      const end = weekDates[6];
      const startStr = `${start.getDate()} ${HEBREW_MONTHS[start.getMonth()]}`;
      const endStr = `${end.getDate()} ${HEBREW_MONTHS[end.getMonth()]} ${end.getFullYear()}`;
      return `${startStr} – ${endStr}`;
    }
    return `${HEBREW_MONTHS[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`;
  }, [viewMode, weekDates, anchorDate]);

  const handleNavigate = (direction: -1 | 1) => {
    if (viewMode === 'week') {
      setAnchorDate((prev) => addDays(prev, direction * 7));
    } else {
      setAnchorDate(
        (prev) => new Date(prev.getFullYear(), prev.getMonth() + direction, 1)
      );
    }
  };

  const openAddModal = (dateKey?: string) => {
    setEditingShift(null);
    setFormDate(dateKey || toDateKey(new Date()));
    setFormStartTime('08:30');
    setFormEndTime('17:30');
    setFormType('support');
    setFormAssigneesText('');
    setFormNotes('');
    setEditorOpen(true);
  };

  const openEditModal = (shift: Shift) => {
    setEditingShift(shift);
    setFormDate(shift.date);
    setFormStartTime(shift.startTime);
    setFormEndTime(shift.endTime);
    setFormType(shift.type);
    setFormAssigneesText(shift.assignees.join(', '));
    setFormNotes(shift.notes || '');
    setEditorOpen(true);
  };

  const toggleMemberInForm = (name: string) => {
    const current = formAssigneesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (current.includes(name)) {
      setFormAssigneesText(current.filter((n) => n !== name).join(', '));
    } else {
      setFormAssigneesText([...current, name].join(', '));
    }
  };

  const handleSaveShiftForm = (e: React.FormEvent) => {
    e.preventDefault();
    const assignees = formAssigneesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!formDate || assignees.length === 0) {
      onNotify('נא למלא תאריך ולפחות תורן אחד.', 'error');
      return;
    }

    if (editingShift) {
      onUpdateShift({
        ...editingShift,
        date: formDate,
        startTime: formStartTime,
        endTime: formEndTime,
        type: formType,
        assignees,
        notes: formNotes.trim() || undefined,
        updatedAt: new Date().toISOString(),
      });
      onNotify('המשמרת עודכנה בהצלחה.', 'success');
    } else {
      onAddShift({
        date: formDate,
        startTime: formStartTime,
        endTime: formEndTime,
        type: formType,
        assignees,
        notes: formNotes.trim() || undefined,
      });
      onNotify('משמרת חדשה נוספה ללוח.', 'success');
    }
    setEditorOpen(false);
  };

  const handleGenerateRotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (genSelectedMembers.length === 0) {
      onNotify('יש לבחור לפחות חבר צוות אחד לסבב.', 'error');
      return;
    }
    const start = parseDateKey(genStartDate);
    const hasNonFridayShifts = Array.from(
      { length: genDaysCount },
      (_, index) => addDays(start, index).getDay()
    ).some((dayOfWeek) => dayOfWeek !== 5 && !(genSkipWeekend && dayOfWeek === 6));
    if (
      genMode !== 'oncall' &&
      genPeriod === 'both' &&
      hasNonFridayShifts &&
      genSelectedMembers.length < 2
    ) {
      onNotify(
        'ליצירת משמרות בוקר וערב יש לבחור לפחות שני עובדים.',
        'error'
      );
      return;
    }
    const newShifts: Omit<Shift, 'id' | 'updatedAt'>[] = [];
    let memberCursor = 0;

    for (let i = 0; i < genDaysCount; i++) {
      const current = addDays(start, i);
      const dayOfWeek = current.getDay();
      if (genSkipWeekend && dayOfWeek === 6) {
        continue;
      }
      const dateKey = toDateKey(current);
      if (dayOfWeek === 5) {
        const person =
          genSelectedMembers[memberCursor % genSelectedMembers.length];
        const type: ShiftType = genMode === 'both' ? 'support' : genMode;
        const isOnCall = type === 'oncall';
        newShifts.push({
          date: dateKey,
          startTime: isOnCall ? '00:00' : '08:30',
          endTime: isOnCall ? '23:59' : '17:30',
          type,
          assignees: [person],
          notes: 'משמרת בוקר ביום שישי — נוצרה אוטומטית בסבב תורנויות',
        });
        memberCursor += 1;
        continue;
      }

      const morningMember =
        genSelectedMembers[memberCursor % genSelectedMembers.length];
      const eveningMember =
        genSelectedMembers[
          (memberCursor + 1) % genSelectedMembers.length
        ];

      if (genMode === 'both') {
        if (genPeriod === 'both' || genPeriod === 'morning') {
          const supportPerson =
            genPeriod === 'both'
              ? morningMember
              : genSelectedMembers[
                  memberCursor % genSelectedMembers.length
                ];
          newShifts.push({
            date: dateKey,
            startTime: '08:30',
            endTime: '17:30',
            type: 'support',
            assignees: [supportPerson],
            notes: 'משמרת בוקר — נוצרה אוטומטית בסבב תורנויות',
          });
        }
        if (genPeriod === 'both' || genPeriod === 'evening') {
          const qaPerson =
            genPeriod === 'both'
              ? eveningMember
              : genSelectedMembers[
                  memberCursor % genSelectedMembers.length
                ];
          newShifts.push({
            date: dateKey,
            startTime: '17:30',
            endTime: '23:59',
            type: 'qa',
            assignees: [qaPerson],
            notes: 'משמרת ערב — נוצרה אוטומטית בסבב תורנויות',
          });
        }
        memberCursor += genPeriod === 'both' ? 2 : 1;
      } else {
        if (genMode === 'oncall') {
          const person =
            genSelectedMembers[memberCursor % genSelectedMembers.length];
          newShifts.push({
            date: dateKey,
            startTime: '00:00',
            endTime: '23:59',
            type: 'oncall',
            assignees: [person],
            notes: 'משמרת כוננות — נוצרה אוטומטית בסבב תורנויות',
          });
          memberCursor += 1;
        } else {
          if (genPeriod === 'both' || genPeriod === 'morning') {
            const morningPerson =
              genPeriod === 'both'
                ? morningMember
                : genSelectedMembers[
                    memberCursor % genSelectedMembers.length
                  ];
            newShifts.push({
              date: dateKey,
              startTime: '08:30',
              endTime: '17:30',
              type: genMode,
              assignees: [morningPerson],
              notes: 'משמרת בוקר — נוצרה אוטומטית בסבב תורנויות',
            });
          }
          if (genPeriod === 'both' || genPeriod === 'evening') {
            const eveningPerson =
              genPeriod === 'both'
                ? eveningMember
                : genSelectedMembers[
                    memberCursor % genSelectedMembers.length
                  ];
            newShifts.push({
              date: dateKey,
              startTime: '17:30',
              endTime: '23:59',
              type: genMode,
              assignees: [eveningPerson],
              notes: 'משמרת ערב — נוצרה אוטומטית בסבב תורנויות',
            });
          }
          memberCursor += genPeriod === 'both' ? 2 : 1;
        }
      }
    }

    if (newShifts.length === 0) {
      onNotify(
        'לא נוצרו משמרות בטווח שנבחר. יש לבדוק את התאריכים ואפשרות דילוג על סופי שבוע.',
        'error'
      );
      return;
    }

    const endDateKey = toDateKey(addDays(start, Math.max(0, genDaysCount - 1)));
    setGeneratorOpen(false);
    const existingShifts = shifts.filter(
      (shift) => shift.date >= genStartDate && shift.date <= endDateKey
    );
    if (existingShifts.length > 0) {
      setPendingRotation({
        shifts: newShifts,
        from: genStartDate,
        to: endDateKey,
      });
      return;
    }

    onBulkAddShifts(newShifts);
    onNotify(`נוצרו ${newShifts.length} משמרות בסבב בהצלחה.`, 'success');
  };

  const handleConfirmRotation = () => {
    if (!pendingRotation) return;
    onBulkAddShifts(pendingRotation.shifts, {
      from: pendingRotation.from,
      to: pendingRotation.to,
      types: ['support', 'qa', 'oncall'],
    });
    onNotify(
      `המשמרות הקיימות בטווח נמחקו ונוצרו ${pendingRotation.shifts.length} משמרות חדשות.`,
      'success'
    );
    setPendingRotation(null);
  };

  const handleOpenSwap = () => {
    const upcoming = [...shifts]
      .filter((s) => s.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date));
    const pool = upcoming.length >= 2 ? upcoming : shifts;
    setSwapIdA(pool[0]?.id || '');
    setSwapIdB(pool[1]?.id || '');
    setSwapOpen(true);
  };

  const handleConfirmSwap = (e: React.FormEvent) => {
    e.preventDefault();
    if (!swapIdA || !swapIdB || swapIdA === swapIdB) {
      onNotify('יש לבחור שתי משמרות שונות להחלפה.', 'error');
      return;
    }
    onSwapShifts(swapIdA, swapIdB);
    setSwapOpen(false);
    onNotify('התורנים הוחלפו בהצלחה בין המשמרות.', 'success');
  };

  const handleExportCsv = () => {
    const csv = exportShiftsToCsv(shifts);
    triggerFileDownload(
      csv,
      `qa-shifts-${toDateKey(new Date())}.csv`,
      'text/csv;charset=utf-8;'
    );
    onNotify('לוח המשמרות יוצא לקובץ CSV.', 'success');
  };

  const handleExportJson = () => {
    const json = JSON.stringify({ shifts }, null, 2);
    triggerFileDownload(
      json,
      `qa-shifts-${toDateKey(new Date())}.json`,
      'application/json'
    );
    onNotify('לוח המשמרות יוצא לקובץ JSON.', 'success');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(content);
          const list: Shift[] = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.shifts)
            ? parsed.shifts
            : [];
          if (list.length === 0) {
            onNotify('לא נמצאו משמרות תקינות בקובץ ה-JSON.', 'error');
            return;
          }
          onImportShifts(list);
          onNotify(`יובאו ${list.length} משמרות בהצלחה.`, 'success');
        } else {
          const list = parseImportedCsvShifts(content);
          if (list.length === 0) {
            onNotify('לא נמצאו שורות משמרות תקינות בקובץ ה-CSV.', 'error');
            return;
          }
          onImportShifts(list);
          onNotify(`יובאו ${list.length} משמרות מקובץ CSV.`, 'success');
        }
      } catch {
        onNotify('שגיאה בקריאת הקובץ. ודא שהפורמט תקין.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const sortedShiftsForSwap = useMemo(() => {
    return [...shifts].sort((a, b) => a.date.localeCompare(b.date));
  }, [shifts]);

  return (
    <section
      aria-label="ניהול לוח תורניות משמרות"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-blue-600 shrink-0" />
              <h2 className="text-lg font-bold text-slate-900">
                לוח תורניות משמרות
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              מעקב שבועי וחודשי אחר תורני תמיכה, בדיקות וכוננות של צוות ה-QA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isReadOnly && (
              <>
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>הוסף משמרת</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGenSelectedMembers(
                      teamMembers.filter((m) => m.active).map((m) => m.name)
                    );
                    setGeneratorOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                  <span>מחולל סבב</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenSwap}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
                  <span>החלפת תורן</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="ייצוא לקובץ CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="ייצוא לקובץ JSON"
            >
              <Download className="h-3.5 w-3.5" />
              <span>JSON</span>
            </button>

            {!isReadOnly && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>ייבוא</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Second row: View mode switch + Date navigation + Type Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Date Navigation */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => handleNavigate(-1)}
                className="rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
                aria-label="תקופה קודמת"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(new Date())}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white rounded-md transition-colors cursor-pointer"
              >
                היום
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(1)}
                className="rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
                aria-label="תקופה הבאה"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <span className="text-sm font-semibold text-slate-800 tabular-nums">
              {rangeLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Shift Type Filter */}
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="סינון סוג משמרת"
            >
              {(
                [
                  { id: 'all', label: 'הכל' },
                  { id: 'support', label: 'תמיכה' },
                  { id: 'qa', label: 'בדיקות' },
                  { id: 'oncall', label: 'כוננות' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTypeFilter(item.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    typeFilter === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Weekly / Monthly Switch */}
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="תצוגת לוח"
            >
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  viewMode === 'week'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                שבועי
              </button>
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  viewMode === 'month'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                חודשי
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 divide-y md:divide-y-0 md:gap-px md:bg-slate-200">
          {weekDates.map((day) => {
            const dateKey = toDateKey(day);
            const dayShifts = shiftsByDate.get(dateKey) || [];
            const isToday = dateKey === todayKey;
            const isWeekend = day.getDay() === 5 || day.getDay() === 6;

            return (
              <div
                key={dateKey}
                className={`flex min-h-[170px] flex-col justify-between p-3.5 ${
                  isToday
                    ? 'bg-blue-50/40'
                    : isWeekend
                    ? 'bg-slate-50/70'
                    : 'bg-white'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-semibold ${
                          isToday ? 'text-blue-700' : 'text-slate-700'
                        }`}
                      >
                        יום {HEBREW_DAYS_FULL[day.getDay()]}
                      </span>
                      {isToday && (
                        <span className="text-[11px] font-semibold text-blue-600">
                          · היום
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'font-bold text-blue-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {formatShortDate(dateKey)}
                    </span>
                  </div>

                  {dayShifts.length > 0 ? (
                    <div className="space-y-2">
                      {dayShifts.map((shift) => {
                        const meta = SHIFT_TYPE_META[shift.type];
                        return (
                          <div
                            key={shift.id}
                            className="group rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold border ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                              >
                                {meta.shortLabel}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {shift.startTime}–{shift.endTime}
                              </span>
                            </div>

                            <div className="mt-1.5 text-sm font-semibold text-slate-900 leading-snug">
                              {shift.assignees.join(', ')}
                            </div>

                            {shift.notes && (
                              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                {shift.notes}
                              </p>
                            )}

                            {!isReadOnly && (
                              <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(shift)}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                  aria-label="ערוך משמרת"
                                  title="ערוך משמרת"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteShift(shift)}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                  aria-label="מחק משמרת"
                                  title="מחק משמרת"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-4 text-center text-xs text-slate-400">
                      אין משמרות
                    </p>
                  )}
                </div>

                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => openAddModal(dateKey)}
                    className="mt-3 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-slate-200 py-1.5 text-xs font-medium text-slate-500 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>הוסף</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Monthly Calendar View */
        <div>
          {/* Desktop Monthly Grid */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600">
              {HEBREW_DAYS_SHORT.map((d, idx) => (
                <div key={idx} className="py-2.5">
                  יום {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px bg-slate-200">
              {monthDates.map((day) => {
                const dateKey = toDateKey(day);
                const isCurrentMonth =
                  day.getMonth() === anchorDate.getMonth();
                const isToday = dateKey === todayKey;
                const dayShifts = shiftsByDate.get(dateKey) || [];

                return (
                  <div
                    key={dateKey}
                    className={`min-h-[118px] p-2 transition-colors ${
                      isToday
                        ? 'bg-blue-50/50'
                        : isCurrentMonth
                        ? 'bg-white'
                        : 'bg-slate-50/70'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs tabular-nums ${
                          isToday
                            ? 'bg-blue-600 font-bold text-white'
                            : isCurrentMonth
                            ? 'font-medium text-slate-800'
                            : 'text-slate-400'
                        }`}
                      >
                        {day.getDate()}
                      </span>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => openAddModal(dateKey)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                          title={`הוסף משמרת ל-${formatShortDate(dateKey)}`}
                          aria-label={`הוסף משמרת ל-${formatShortDate(dateKey)}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      {dayShifts.map((shift) => {
                        const meta = SHIFT_TYPE_META[shift.type];
                        return (
                          <div
                            key={shift.id}
                            className={`flex items-center justify-between gap-1 rounded border px-1.5 py-1 text-[11px] ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                          >
                            <button
                              type="button"
                              disabled={isReadOnly}
                              onClick={() => !isReadOnly && openEditModal(shift)}
                              className={`truncate text-right font-medium ${
                                !isReadOnly ? 'hover:underline cursor-pointer' : 'cursor-default'
                              }`}
                              title={`${meta.label}: ${shift.assignees.join(
                                ', '
                              )} (${shift.startTime}–${shift.endTime})`}
                            >
                              <span className="font-semibold">
                                {meta.shortLabel}:
                              </span>{' '}
                              {shift.assignees.join(', ')}
                            </button>
                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteShift(shift)}
                                className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
                                aria-label="מחק משמרת"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Monthly List View */}
          <div className="divide-y divide-slate-100 md:hidden">
            {monthDates
              .filter((d) => d.getMonth() === anchorDate.getMonth())
              .map((day) => {
                const dateKey = toDateKey(day);
                const dayShifts = shiftsByDate.get(dateKey) || [];
                const isToday = dateKey === todayKey;

                return (
                  <div
                    key={dateKey}
                    className={`p-3.5 ${isToday ? 'bg-blue-50/40' : 'bg-white'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          isToday ? 'text-blue-700' : 'text-slate-800'
                        }`}
                      >
                        יום {HEBREW_DAYS_FULL[day.getDay()]} ·{' '}
                        {formatShortDate(dateKey)}
                        {isToday ? ' (היום)' : ''}
                      </span>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => openAddModal(dateKey)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>הוסף</span>
                        </button>
                      )}
                    </div>
                    {dayShifts.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {dayShifts.map((shift) => {
                          const meta = SHIFT_TYPE_META[shift.type];
                          return (
                            <div
                              key={shift.id}
                              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                            >
                              <div>
                                <div className="flex items-center gap-2 text-xs">
                                  <span className={`font-semibold ${meta.textClass}`}>
                                    {meta.label}
                                  </span>
                                  <span className="font-mono text-slate-400 tabular-nums">
                                    {shift.startTime}–{shift.endTime}
                                  </span>
                                </div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {shift.assignees.join(', ')}
                                </div>
                              </div>
                              {!isReadOnly && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(shift)}
                                    className="p-1.5 text-slate-500 hover:text-slate-900"
                                    aria-label="ערוך"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteShift(shift)}
                                    className="p-1.5 text-slate-500 hover:text-red-600"
                                    aria-label="מחק"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Add / Edit Shift Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingShift ? 'עריכת משמרת' : 'הוספת משמרת חדשה'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="סגור"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveShiftForm} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    תאריך
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    סוג משמרת
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as ShiftType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="support">תמיכה</option>
                    <option value="qa">בדיקות QA</option>
                    <option value="oncall">כוננות</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    שעת התחלה
                  </label>
                  <input
                    type="time"
                    required
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    שעת סיום
                  </label>
                  <input
                    type="time"
                    required
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  שם התורן/ים (מופרדים בפסיק)
                </label>
                <input
                  type="text"
                  required
                  placeholder="לדוגמה: נועה לוי, איתי כהן"
                  value={formAssigneesText}
                  onChange={(e) => setFormAssigneesText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {teamMembers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {teamMembers
                      .filter((m) => m.active)
                      .map((m) => {
                        const selected = formAssigneesText
                          .split(',')
                          .map((s) => s.trim())
                          .includes(m.name);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleMemberInForm(m.name)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'border-blue-600 bg-blue-50 text-blue-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {m.name}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  הערות למשמרת (אופציונלי)
                </label>
                <textarea
                  rows={2}
                  placeholder="לדוגמה: דגש על בדיקות רגרסיה לפני עלייה לפרודקשן"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  {editingShift ? 'שמור שינויים' : 'הוסף משמרת'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auto-Rotation Generator Modal */}
      {generatorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                מחולל סבב תורנויות אוטומטי
              </h3>
              <button
                type="button"
                onClick={() => setGeneratorOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateRotation} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    תאריך התחלה
                  </label>
                  <input
                    type="date"
                    required
                    value={genStartDate}
                    onChange={(e) => setGenStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    מספר ימים קדימה
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={genDaysCount}
                    onChange={(e) =>
                      setGenDaysCount(Math.max(1, Number(e.target.value) || 7))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  תבנית משמרות לייצור
                </label>
                <select
                  value={genMode}
                  onChange={(e) =>
                    setGenMode(e.target.value as 'both' | ShiftType)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="both">משמרת בוקר (תמיכה) + משמרת ערב (QA)</option>
                  <option value="support">משמרת תמיכה בלבד</option>
                  <option value="qa">משמרת בדיקות QA בלבד</option>
                  <option value="oncall">משמרת כוננות בלבד</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  משמרות לייצור
                </label>
                <select
                  value={genPeriod}
                  onChange={(e) =>
                    setGenPeriod(
                      e.target.value as 'both' | 'morning' | 'evening'
                    )
                  }
                  disabled={genMode === 'oncall'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="both">בוקר וערב (ברירת מחדל)</option>
                  <option value="morning">בוקר בלבד</option>
                  <option value="evening">ערב בלבד</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  חברי הצוות המשתתפים בסבב
                </label>
                <p className="mb-2 text-xs text-slate-500">
                  השמות כוללים את כל חברי הצוות. בבחירת בוקר וערב, העובדים יתחלפו
                  בסבב ובכל יום ישובצו שני עובדים שונים.
                </p>
                <div className="flex flex-wrap gap-2">
                  {teamMembers.map((member) => {
                    const checked = genSelectedMembers.includes(member.name);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() =>
                          setGenSelectedMembers((prev) =>
                            checked
                              ? prev.filter((name) => name !== member.name)
                              : [...prev, member.name]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {member.name}
                        {!member.active && (
                          <span className="ms-1 text-slate-400">
                            (לא בסבב)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genSkipWeekend}
                    onChange={(e) => setGenSkipWeekend(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>דלג על ימי שבת</span>
                </label>
                <p className="text-slate-500">
                  בימי שישי תיווצר תמיד משמרת בוקר אחת עם עובד אחד.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setGeneratorOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  צור סבב משמרות
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Swap Modal */}
      {swapOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                החלפת תורנים בין משמרות
              </h3>
              <button
                type="button"
                onClick={() => setSwapOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSwap} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  משמרת ראשונה
                </label>
                <select
                  value={swapIdA}
                  onChange={(e) => setSwapIdA(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {sortedShiftsForSwap.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatShortDate(s.date)} · {SHIFT_TYPE_META[s.type].shortLabel} ·{' '}
                      {s.assignees.join(', ')} ({s.startTime}–{s.endTime})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  משמרת שנייה להחלפה מולה
                </label>
                <select
                  value={swapIdB}
                  onChange={(e) => setSwapIdB(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {sortedShiftsForSwap.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatShortDate(s.date)} · {SHIFT_TYPE_META[s.type].shortLabel} ·{' '}
                      {s.assignees.join(', ')} ({s.startTime}–{s.endTime})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSwapOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  החלף תורנים
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteShift)}
        title="מחיקת משמרת"
        description={
          pendingDeleteShift
            ? `האם למחוק את משמרת ה${
                SHIFT_TYPE_META[pendingDeleteShift.type].shortLabel
              } בתאריך ${formatShortDate(
                pendingDeleteShift.date
              )} (${pendingDeleteShift.assignees.join(', ')})?`
            : ''
        }
        confirmLabel="מחק משמרת"
        onConfirm={() => {
          if (pendingDeleteShift) {
            onDeleteShift(pendingDeleteShift.id);
            onNotify('המשמרת נמחקה.', 'info');
          }
          setPendingDeleteShift(null);
        }}
        onCancel={() => setPendingDeleteShift(null)}
      />
      <ConfirmModal
        isOpen={Boolean(pendingRotation)}
        title="החלפת משמרות בטווח שנבחר"
        description={
          pendingRotation
            ? `כבר קיימות משמרות בין ${formatShortDate(
                pendingRotation.from
              )} ל-${formatShortDate(
                pendingRotation.to
              )}. אישור ימחק את כל המשמרות בתאריכים האלה ויצור ${pendingRotation.shifts.length} משמרות חדשות.`
            : ''
        }
        confirmLabel="מחק וצור סבב"
        onConfirm={handleConfirmRotation}
        onCancel={() => setPendingRotation(null)}
      />
    </section>
  );
}
