import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FilterX,
  Hourglass,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
  CheckCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { exportLogsToCsv, triggerFileDownload } from '../services/storageAdapter';
import {
  LOG_STATUS_META,
  LogStatus,
  TeamMember,
  TestLogEntry,
} from '../types/qa';
import {
  formatDateTimeHebrew,
  toDateKey,
  toLocalDateTimeInputValue,
} from '../utils/dateUtils';
import { ConfirmModal } from './ConfirmModal';

interface TestLogSectionProps {
  logs: TestLogEntry[];
  teamMembers: TeamMember[];
  isReadOnly: boolean;
  externalStatusFilter?: { status: LogStatus | 'all'; nonce: number } | null;
  onAddLog: (entry: Omit<TestLogEntry, 'id' | 'updatedAt'>) => void;
  onUpdateLog: (entry: TestLogEntry) => void;
  onDeleteLog: (id: string) => void;
  onNotify: (text: string, variant?: 'success' | 'error' | 'info') => void;
}

function getStatusIcon(status: LogStatus) {
  switch (status) {
    case 'testing':
      return Clock;
    case 'passed':
      return CheckCircle2;
    case 'failed':
      return XCircle;
    case 'waiting_dev':
      return Hourglass;
    case 'resolved':
      return CheckCheck;
  }
}

const ALL_STATUSES: LogStatus[] = [
  'testing',
  'passed',
  'failed',
  'waiting_dev',
  'resolved',
];

export function TestLogSection({
  logs,
  teamMembers,
  isReadOnly,
  externalStatusFilter,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
  onNotify,
}: TestLogSectionProps) {
  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LogStatus | 'all'>('all');
  const [testerFilter, setTesterFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  useEffect(() => {
    if (externalStatusFilter) {
      setStatusFilter(externalStatusFilter.status);
    }
  }, [externalStatusFilter]);

  // Quick-add inline collapsible or modal editor
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TestLogEntry | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [ticketKey, setTicketKey] = useState('');
  const [ticketUrl, setTicketUrl] = useState('');
  const [tester, setTester] = useState(teamMembers[0]?.name || '');
  const [devTeam, setDevTeam] = useState('');
  const [environment, setEnvironment] = useState('Staging');
  const [status, setStatus] = useState<LogStatus>('testing');
  const [timestamp, setTimestamp] = useState(() => toLocalDateTimeInputValue());

  const [pendingDeleteLog, setPendingDeleteLog] =
    useState<TestLogEntry | null>(null);

  const uniqueTesters = useMemo(() => {
    const set = new Set<string>();
    teamMembers.forEach((m) => set.add(m.name));
    logs.forEach((l) => {
      if (l.tester) set.add(l.tester);
    });
    return Array.from(set);
  }, [logs, teamMembers]);

  const statusCounts = useMemo(() => {
    const counts: Record<LogStatus | 'all', number> = {
      all: logs.length,
      testing: 0,
      passed: 0,
      failed: 0,
      waiting_dev: 0,
      resolved: 0,
    };
    for (const entry of logs) {
      counts[entry.status] = (counts[entry.status] || 0) + 1;
    }
    return counts;
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...logs]
      .filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) {
          return false;
        }
        if (testerFilter !== 'all' && item.tester !== testerFilter) {
          return false;
        }
        if (dateFilter && !item.timestamp.startsWith(dateFilter)) {
          return false;
        }
        if (q) {
          const haystack = [
            item.title,
            item.details,
            item.ticketKey,
            item.tester,
            item.devTeam,
            item.environment,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [logs, searchQuery, statusFilter, testerFilter, dateFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    testerFilter !== 'all' ||
    Boolean(dateFilter);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setTesterFilter('all');
    setDateFilter('');
  };

  const resetForm = () => {
    setEditingEntry(null);
    setTitle('');
    setDetails('');
    setTicketKey('');
    setTicketUrl('');
    setTester(teamMembers[0]?.name || '');
    setDevTeam('');
    setEnvironment('Staging');
    setStatus('testing');
    setTimestamp(toLocalDateTimeInputValue());
  };

  const openNewForm = () => {
    resetForm();
    setShowQuickAdd(true);
  };

  const openEditForm = (entry: TestLogEntry) => {
    setEditingEntry(entry);
    setTitle(entry.title);
    setDetails(entry.details || '');
    setTicketKey(entry.ticketKey || '');
    setTicketUrl(entry.ticketUrl || '');
    setTester(entry.tester);
    setDevTeam(entry.devTeam || '');
    setEnvironment(entry.environment || '');
    setStatus(entry.status);
    setTimestamp(entry.timestamp.slice(0, 16));
    setShowQuickAdd(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !tester.trim()) {
      onNotify('יש למלא נושא בדיקה ושם בודק.', 'error');
      return;
    }

    const payload = {
      title: title.trim(),
      details: details.trim() || undefined,
      ticketKey: ticketKey.trim() || undefined,
      ticketUrl: ticketUrl.trim() || undefined,
      tester: tester.trim(),
      devTeam: devTeam.trim() || undefined,
      environment: environment.trim() || undefined,
      status,
      timestamp: timestamp || toLocalDateTimeInputValue(),
    };

    if (editingEntry) {
      onUpdateLog({
        ...editingEntry,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
      onNotify('רשומת הבדיקה עודכנה.', 'success');
    } else {
      onAddLog(payload);
      onNotify('רשומת בדיקה חדשה נשמרה ביומן.', 'success');
    }

    setShowQuickAdd(false);
    resetForm();
  };

  const handleQuickStatusChange = (
    entry: TestLogEntry,
    nextStatus: LogStatus
  ) => {
    if (isReadOnly || entry.status === nextStatus) return;
    onUpdateLog({
      ...entry,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    onNotify(
      `הסטטוס עודכן ל"${LOG_STATUS_META[nextStatus].label}".`,
      'success'
    );
  };

  const handleExportLogsCsv = () => {
    const csv = exportLogsToCsv(filteredLogs);
    triggerFileDownload(
      csv,
      `qa-test-logs-${toDateKey(new Date())}.csv`,
      'text/csv;charset=utf-8;'
    );
    onNotify('יומן הבדיקות יוצא לקובץ CSV.', 'success');
  };

  return (
    <section
      aria-label="יומן בדיקות ותמיכה"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-blue-600 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900">
              יומן בדיקות ותמיכה
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            תיעוד שקוף בזמן אמת של מה נבדק, מי בדק, קישורים למשימות וסטטוס נוכחי.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportLogsCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ייצוא CSV</span>
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() =>
                showQuickAdd && !editingEntry ? setShowQuickAdd(false) : openNewForm()
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>תיעוד בדיקה / פנייה</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Quick-Add / Edit Form */}
      {!isReadOnly && showQuickAdd && (
        <form
          onSubmit={handleSubmitForm}
          className="border-b border-slate-200 bg-slate-50/80 p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {editingEntry
                ? 'עריכת רשומת בדיקה / פנייה'
                : 'הוספה מהירה ליומן הבדיקות'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowQuickAdd(false);
                resetForm();
              }}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label="סגור טופס"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                מה נבדק / נושא הפנייה *
              </label>
              <input
                type="text"
                required
                placeholder="לדוגמה: בדיקת תהליך Checkout לאחר עדכון סליקה"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                מי בדק / תורן *
              </label>
              <input
                type="text"
                list="qa-testers-list"
                required
                placeholder="שם הבודק"
                value={tester}
                onChange={(e) => setTester(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <datalist id="qa-testers-list">
                {uniqueTesters.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                סטטוס
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LogStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {LOG_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                פירוט קצר / ממצאים
              </label>
              <input
                type="text"
                placeholder="תוצאות עיקריות, תנאי קצה או פירוט הבאג שנמצא"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                קבוצת פיתוח מבקשת
              </label>
              <input
                type="text"
                placeholder="לדוגמה: צוות תשלומים"
                value={devTeam}
                onChange={(e) => setDevTeam(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                סביבה
              </label>
              <input
                type="text"
                placeholder="Staging / QA / Prod"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                מזהה משימה / באג
              </label>
              <input
                type="text"
                placeholder="לדוגמה: PAY-420"
                value={ticketKey}
                onChange={(e) => setTicketKey(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                קישור למשימה / באג (אופציונלי)
              </label>
              <input
                type="url"
                placeholder="https://jira.example.com/browse/PAY-420"
                value={ticketUrl}
                onChange={(e) => setTicketUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-left focus:border-blue-500 focus:outline-none"
                dir="ltr"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                תאריך ושעה
              </label>
              <input
                type="datetime-local"
                value={timestamp}
                onChange={(e) => setTimestamp(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowQuickAdd(false);
                resetForm();
              }}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ביטול
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingEntry ? 'שמור שינויים' : 'הוסף רשומה'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="space-y-3 border-b border-slate-100 bg-slate-50/40 p-4">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            הכל (<span className="tabular-nums">{statusCounts.all}</span>)
          </button>
          {ALL_STATUSES.map((st) => {
            const meta = LOG_STATUS_META[st];
            const isActive = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  isActive
                    ? `${meta.bgClass} ${meta.textClass} ${meta.borderClass} font-semibold`
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {meta.label} (<span className="tabular-nums">{statusCounts[st]}</span>)
              </button>
            );
          })}
        </div>

        {/* Search + Tester + Date Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="חיפוש חופשי לפי נושא, פירוט, קוד משימה, קבוצת פיתוח..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={testerFilter}
              onChange={(e) => setTesterFilter(e.target.value)}
              aria-label="סינון לפי בודק"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">כל הבודקים</option>
              {uniqueTesters.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 sm:col-span-3">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="סינון לפי תאריך"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 tabular-nums focus:border-blue-500 focus:outline-none"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                title="נקה סינון"
                aria-label="נקה סינון"
              >
                <FilterX className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Table View */}
      {filteredLogs.length > 0 ? (
        <>
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">תאריך ושעה</th>
                  <th className="py-3 px-4">מה נבדק / נושא הפנייה</th>
                  <th className="py-3 px-4">בודק</th>
                  <th className="py-3 px-4">קבוצת פיתוח · סביבה</th>
                  <th className="py-3 px-4">סטטוס</th>
                  {!isReadOnly && <th className="py-3 px-4 text-left">פעולות</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((entry) => {
                  const meta = LOG_STATUS_META[entry.status];
                  const StatusIcon = getStatusIcon(entry.status);
                  const { dateLabel, timeLabel } = formatDateTimeHebrew(
                    entry.timestamp
                  );

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs text-slate-600 tabular-nums">
                        <div className="font-medium text-slate-800">
                          {dateLabel}
                        </div>
                        <div className="text-slate-400">{timeLabel}</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-md">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {entry.title}
                        </div>
                        {entry.details && (
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {entry.details}
                          </p>
                        )}
                        {(entry.ticketKey || entry.ticketUrl) && (
                          <div className="mt-1.5 flex items-center gap-2 text-xs">
                            {entry.ticketUrl ? (
                              <a
                                href={entry.ticketUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono font-medium text-blue-600 hover:underline"
                              >
                                <span>{entry.ticketKey || 'קישור למשימה'}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="font-mono text-slate-500">
                                {entry.ticketKey}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-800">
                        {entry.tester}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600">
                        {entry.devTeam || entry.environment ? (
                          <span>
                            {entry.devTeam || 'כללי'}
                            {entry.environment && (
                              <>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span className="font-mono text-slate-700">
                                  {entry.environment}
                                </span>
                              </>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isReadOnly ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>{meta.label}</span>
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <StatusIcon
                              className={`h-4 w-4 shrink-0 ${meta.textClass}`}
                            />
                            <select
                              value={entry.status}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  entry,
                                  e.target.value as LogStatus
                                )
                              }
                              aria-label={`שנה סטטוס עבור ${entry.title}`}
                              className={`rounded-md border px-2 py-1 text-xs font-semibold cursor-pointer focus:outline-none ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                            >
                              {ALL_STATUSES.map((st) => (
                                <option
                                  key={st}
                                  value={st}
                                  className="bg-white text-slate-900"
                                >
                                  {LOG_STATUS_META[st].label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </td>

                      {!isReadOnly && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-left">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(entry)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                              aria-label="ערוך רשומה"
                              title="ערוך"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteLog(entry)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              aria-label="מחק רשומה"
                              title="מחק"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Cards View */}
          <div className="divide-y divide-slate-100 lg:hidden">
            {filteredLogs.map((entry) => {
              const meta = LOG_STATUS_META[entry.status];
              const StatusIcon = getStatusIcon(entry.status);
              const { dateLabel, timeLabel } = formatDateTimeHebrew(
                entry.timestamp
              );

              return (
                <div key={entry.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs text-slate-500 tabular-nums">
                      <span>{dateLabel}</span>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{timeLabel}</span>
                    </div>

                    {isReadOnly ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" />
                        <span>{meta.label}</span>
                      </span>
                    ) : (
                      <select
                        value={entry.status}
                        onChange={(e) =>
                          handleQuickStatusChange(
                            entry,
                            e.target.value as LogStatus
                          )
                        }
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                      >
                        {ALL_STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-white text-slate-900"
                          >
                            {LOG_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {entry.title}
                  </h3>

                  {entry.details && (
                    <p className="text-xs leading-relaxed text-slate-600">
                      {entry.details}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      {entry.tester}
                    </span>
                    {entry.devTeam && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span>{entry.devTeam}</span>
                      </>
                    )}
                    {entry.environment && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono">{entry.environment}</span>
                      </>
                    )}
                    {entry.ticketUrl && (
                      <>
                        <span className="text-slate-300">·</span>
                        <a
                          href={entry.ticketUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-medium text-blue-600 hover:underline"
                        >
                          <span>{entry.ticketKey || 'משימה'}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </>
                    )}
                  </div>

                  {!isReadOnly && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(entry)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>ערוך</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteLog(entry)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>מחק</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {hasActiveFilters
              ? 'לא נמצאו רשומות התואמות לסינון הנוכחי'
              : 'עדיין לא תועדו בדיקות או פניות תמיכה'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasActiveFilters
              ? 'נסה לנקות את הסינון או לשנות את מילות החיפוש.'
              : 'לחץ על "תיעוד בדיקה / פנייה" כדי להוסיף את הרשומה הראשונה.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              נקה סינון
            </button>
          ) : (
            !isReadOnly && (
              <button
                type="button"
                onClick={openNewForm}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                + תיעוד בדיקה ראשונה
              </button>
            )
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteLog)}
        title="מחיקת רשומת בדיקה"
        description={
          pendingDeleteLog
            ? `האם למחוק לצמיתות את "${pendingDeleteLog.title}"?`
            : ''
        }
        confirmLabel="מחק רשומה"
        onConfirm={() => {
          if (pendingDeleteLog) {
            onDeleteLog(pendingDeleteLog.id);
            onNotify('הרשומה נמחקה.', 'info');
          }
          setPendingDeleteLog(null);
        }}
        onCancel={() => setPendingDeleteLog(null)}
      />
    </section>
  );
}
